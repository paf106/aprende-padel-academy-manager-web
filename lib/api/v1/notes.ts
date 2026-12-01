import { z } from 'zod'
import { defineRoute, noContent, ok } from '@/lib/api/define'
import { ApiProblem, problems } from '@/lib/api/problem'
import { dbError } from '@/lib/core/db-error'
import { idParam } from '@/lib/api/v1/schemas'
import { NOTE_MAX_LENGTH, readNote, saveNote, sessionTeacher, type SessionNote } from '@/lib/services/notes'
import { getSupabaseService } from '@/lib/supabase/service'
import type { Principal } from '@/lib/services/types'

const note = z.object({
  body: z.string().describe('Texto de la nota.'),
  updatedAt: z.string().describe('Momento de la última edición (ISO 8601). También es el `ETag`.'),
  updatedBy: z.string().nullable().describe('Email de quien la editó por última vez.'),
})

const etagOf = (value: SessionNote) => `"${value.updatedAt}"`

/** Admins can reach any class; a teacher only their own (the others look like they do not exist). */
async function authorize(principal: Principal, sessionId: string) {
  if (principal.role === 'student') throw problems.forbidden()
  const teacher = await sessionTeacher(principal.organizationId, sessionId)
  if (!teacher || (principal.role === 'teacher' && teacher !== principal.teacherId)) {
    throw problems.notFound('No encontramos la clase.', 'class_not_found')
  }
  if (principal.role === 'teacher') {
    const { data, error } = await getSupabaseService()
      .schema('core')
      .from('teachers')
      .select('active')
      .eq('organization_id', principal.organizationId)
      .eq('id', principal.teacherId)
      .maybeSingle()
    if (error) throw dbError('read the teacher of a login', error)
    if (!data?.active) throw problems.forbidden('Tu cuenta no está activa.')
  }
  return principal
}

export const getNote = defineRoute({
  method: 'GET',
  path: '/classes/{id}/note',
  operationId: 'getClassNote',
  summary: 'Nota interna de la clase',
  description:
    'Lo que se trabajó en la clase y comentarios. Es interno: los alumnos no tienen acceso. Responde `404 note_not_found` si la clase no tiene nota. Lleva `ETag`.',
  tags: ['Clases'],
  roles: ['admin', 'teacher', 'student'],
  params: idParam,
  response: { status: 200, schema: note, description: 'La nota.' },
  handler: async ({ ctx, params }) => {
    await authorize(ctx.principal, params.id)
    const found = await readNote(ctx.principal.organizationId, params.id)
    if (!found) throw problems.notFound('Esta clase no tiene nota.', 'note_not_found')
    return ok(found, { ETag: etagOf(found) })
  },
})

export const putNote = defineRoute({
  method: 'PUT',
  path: '/classes/{id}/note',
  operationId: 'saveClassNote',
  summary: 'Escribe la nota de la clase',
  description: `Crea o reemplaza la nota (hasta ${NOTE_MAX_LENGTH} caracteres). Un texto vacío la borra y responde 204. Para reemplazar una nota existente hay que enviar \`If-Match\` con el \`ETag\` leído; si alguien la cambió entre medias responde \`412\` y no se escribe nada. Sin \`If-Match\` solo se puede crear.`,
  tags: ['Clases'],
  roles: ['admin', 'teacher'],
  params: idParam,
  body: z.object({ body: z.string().max(NOTE_MAX_LENGTH, `Máximo ${NOTE_MAX_LENGTH} caracteres.`) }),
  response: { status: 200, schema: note, description: 'La nota actualizada (201 si se ha creado).' },
  handler: async ({ ctx, params, body, request }) => {
    const principal = await authorize(ctx.principal, params.id)
    const header = request.headers.get('if-match')
    const expected = header && header !== '*' ? header.replace(/^"|"$/g, '') : null
    const result = await saveNote(principal, params.id, body.body, expected)
    if (!result.ok) {
      if (result.reason === 'not_found')
        throw problems.notFound('No encontramos la clase.', 'class_not_found')
      if (result.reason === 'changed') {
        throw new ApiProblem(
          412,
          'note_changed',
          'La nota ha cambiado desde que la leíste. Vuelve a cargarla.',
        )
      }
      throw new ApiProblem(500, 'save_failed', 'No se pudo guardar la nota. Inténtalo de nuevo.')
    }
    if (!result.note) return noContent()
    return { status: expected ? 200 : 201, body: result.note, headers: { ETag: etagOf(result.note) } }
  },
})

export const deleteNote = defineRoute({
  method: 'DELETE',
  path: '/classes/{id}/note',
  operationId: 'deleteClassNote',
  summary: 'Borra la nota de la clase',
  description: 'Envía `If-Match` con el `ETag` leído; si la nota cambió responde `412`.',
  tags: ['Clases'],
  roles: ['admin', 'teacher'],
  params: idParam,
  response: { status: 204, description: 'Borrada.' },
  handler: async ({ ctx, params, request }) => {
    const principal = await authorize(ctx.principal, params.id)
    const header = request.headers.get('if-match')
    const current = await readNote(principal.organizationId, params.id)
    if (!current) throw problems.notFound('Esta clase no tiene nota.', 'note_not_found')
    const expected = header && header !== '*' ? header.replace(/^"|"$/g, '') : current.updatedAt
    const result = await saveNote(principal, params.id, '', expected)
    if (!result.ok) {
      if (result.reason === 'changed') {
        throw new ApiProblem(
          412,
          'note_changed',
          'La nota ha cambiado desde que la leíste. Vuelve a cargarla.',
        )
      }
      throw new ApiProblem(500, 'save_failed', 'No se pudo borrar la nota. Inténtalo de nuevo.')
    }
    return noContent()
  },
})
