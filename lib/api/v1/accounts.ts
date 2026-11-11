import { z } from 'zod'
import { defineRoute, ok } from '@/lib/api/define'
import { paginate, pageQuery } from '@/lib/api/pagination'
import { problems } from '@/lib/api/problem'
import { pageOf, uuid } from '@/lib/api/v1/schemas'
import { mutations } from '@/lib/data/mutations'
import { fullName, type AppData } from '@/lib/data/types'

const account = z.object({
  id: uuid,
  name: z.string(),
  members: z.array(z.object({ id: uuid, name: z.string() })),
})

const toAccount = (data: AppData, id: string) => {
  const found = data.accounts.find((a) => a.id === id)
  if (!found) return null
  return {
    id: found.id,
    name: found.name,
    members: data.students.filter((s) => s.accountId === id).map((s) => ({ id: s.id, name: fullName(s) })),
  }
}

const key = (a: { name: string; id: string }) => `${a.name.toLowerCase()}#${a.id}`

export const listAccounts = defineRoute({
  method: 'GET',
  path: '/accounts',
  operationId: 'listAccounts',
  summary: 'Cuentas de cobro',
  description: 'Una cuenta agrupa a los alumnos que pagan juntos: un alumno, una pareja o una familia.',
  tags: ['Cuentas'],
  roles: ['admin'],
  query: pageQuery.extend({ q: z.string().trim().max(100).optional() }),
  response: { status: 200, schema: pageOf(account), description: 'Una página de cuentas.' },
  handler: async ({ ctx, query }) => {
    const data = await ctx.data()
    const items = data.accounts
      .flatMap((a) => toAccount(data, a.id) ?? [])
      .filter((a) => !query.q || a.name.toLowerCase().includes(query.q.toLowerCase()))
      .sort((a, b) => key(a).localeCompare(key(b)))
    return ok(paginate(items, query, key))
  },
})

export const getAccount = defineRoute({
  method: 'GET',
  path: '/accounts/{accountId}',
  operationId: 'getAccount',
  summary: 'Una cuenta',
  tags: ['Cuentas'],
  roles: ['admin'],
  params: z.object({ accountId: uuid }),
  etag: true,
  response: { status: 200, schema: account, description: 'La cuenta.' },
  handler: async ({ ctx, params }) => {
    const found = toAccount(await ctx.data(), params.accountId)
    if (!found) throw problems.notFound('No encontramos la cuenta.', 'account_not_found')
    return ok(found)
  },
})

export const patchAccount = defineRoute({
  method: 'PATCH',
  path: '/accounts/{accountId}',
  operationId: 'renameAccount',
  summary: 'Cambia el nombre de una cuenta',
  tags: ['Cuentas'],
  roles: ['admin'],
  params: z.object({ accountId: uuid }),
  body: z.object({ name: z.string().trim().min(1).max(120) }),
  response: { status: 200, schema: account, description: 'La cuenta actualizada.' },
  current: async ({ ctx, params }) => toAccount(await ctx.data(), params.accountId),
  handler: async ({ ctx, params, body }) => {
    const before = await ctx.data()
    if (!toAccount(before, params.accountId))
      throw problems.notFound('No encontramos la cuenta.', 'account_not_found')
    const after = mutations.renameAccount(before, params.accountId, body.name)
    await ctx.save(before, after)
    return ok(toAccount(after, params.accountId))
  },
})
