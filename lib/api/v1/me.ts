import { z } from 'zod'
import { defineRoute, ok } from '@/lib/api/define'
import { fromAction, problems } from '@/lib/api/problem'
import { updateContactPhone } from '@/lib/services/actions'
import { fullName } from '@/lib/data/types'
import { profileStats } from '@/lib/services/stats'
import { profileOf } from '@/lib/services/views'

const profile = z
  .object({ role: z.enum(['admin', 'teacher', 'student']) })
  .loose()
  .describe('Perfil según el rol.')

export const getMe = defineRoute({
  method: 'GET',
  path: '/me',
  operationId: 'getMe',
  summary: 'Perfil de quien llama',
  description:
    'Alumnos: teléfono, cuenta y miembros. Profesores: nombre, teléfono y sedes. Administradores: solo el email. En todos, `modules`: los módulos que la academia tiene contratados (`classes`, `payments`, `tournaments`...), para saber qué mostrar.',
  tags: ['Perfil'],
  roles: ['admin', 'teacher', 'student'],
  etag: true,
  response: { status: 200, schema: profile, description: 'El perfil.' },
  handler: async ({ ctx }) =>
    ok({ ...profileOf(await ctx.data(), ctx.principal), modules: await ctx.modules() }),
})

export const patchMe = defineRoute({
  method: 'PATCH',
  path: '/me',
  operationId: 'updateMe',
  summary: 'Cambia el teléfono de contacto',
  description:
    'Solo alumnos. En adultos cambia su teléfono; en niños, el del tutor. El email no se puede cambiar desde la API.',
  tags: ['Perfil'],
  roles: ['student'],
  body: z.object({ phone: z.string().min(6).max(24).describe('Teléfono, con prefijo opcional.') }),
  response: { status: 200, schema: profile, description: 'El perfil actualizado.' },
  handler: async ({ ctx, body }) => {
    const principal = ctx.principal
    if (principal.role !== 'student') throw problems.forbidden()
    const before = await ctx.data()
    const result = updateContactPhone(before, principal, body.phone)
    if (!result.ok) throw fromAction(result)
    await ctx.save(before, result.data)
    return ok({ ...profileOf(result.data, principal), modules: await ctx.modules() })
  },
})

const stats = z.object({ role: z.enum(['teacher', 'student']) }).loose()

export const getMyStats = defineRoute({
  method: 'GET',
  path: '/me/stats',
  operationId: 'getMyStats',
  summary: 'Estadísticas del perfil',
  description:
    'Profesores: clases dadas y horas, en la temporada (1 sep – 30 jun) y en total, y las sedes donde han dado clase. Alumnos: clases a las que han asistido (terminadas y sin marcar como falta), también por miembro de la cuenta, y las sedes donde han tenido clase. Se cuentan en la base de datos, así que cubren todo el historial.',
  tags: ['Perfil'],
  roles: ['teacher', 'student'],
  response: { status: 200, schema: stats, description: 'Las estadísticas.' },
  handler: async ({ ctx }) => {
    const principal = ctx.principal
    if (principal.role === 'admin') throw problems.forbidden()
    const data = await ctx.data()
    const names =
      principal.role === 'student'
        ? data.students
            .filter((s) => s.accountId === principal.accountId)
            .map((s) => ({ id: s.id, name: fullName(s) }))
        : []
    return ok(await profileStats(principal, ctx.today, names))
  },
})
