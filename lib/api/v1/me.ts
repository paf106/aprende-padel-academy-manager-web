import { z } from 'zod'
import { defineRoute, ok } from '@/lib/api/define'
import { fromAction, problems } from '@/lib/api/problem'
import { updateContactPhone } from '@/lib/services/actions'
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
    'Alumnos: teléfono, cuenta y miembros. Profesores: nombre, teléfono y sedes. Administradores: solo el email.',
  tags: ['Perfil'],
  roles: ['admin', 'teacher', 'student'],
  etag: true,
  response: { status: 200, schema: profile, description: 'El perfil.' },
  handler: async ({ ctx }) => ok(profileOf(await ctx.data(), ctx.principal)),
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
    return ok(profileOf(result.data, principal))
  },
})
