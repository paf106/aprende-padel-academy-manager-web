'use server'

import { currentAdmin } from '@/lib/auth'
import { SESSION_EXPIRED } from '@/lib/security/identity'
import { NOTE_MAX_LENGTH, saveNote, type SessionNote } from '@/lib/services/notes'
import { isUuid } from '@/lib/core/uuid'

export type NoteSave =
  { ok: true; note: SessionNote | null } | { ok: false; error: string; changed?: boolean }

/** `expectedUpdatedAt` is the version that was read (null when there was no note): a note that changed is not overwritten. */
export async function saveSessionNote(
  sessionId: string,
  body: string,
  expectedUpdatedAt: string | null,
): Promise<NoteSave> {
  const who = await currentAdmin()
  if (!who) return { ok: false, error: SESSION_EXPIRED }
  if (!isUuid(sessionId)) return { ok: false, error: 'La clase no es válida.' }
  if (typeof body !== 'string' || (expectedUpdatedAt !== null && typeof expectedUpdatedAt !== 'string'))
    return { ok: false, error: 'La nota no es válida.' }
  if (body.length > NOTE_MAX_LENGTH) return { ok: false, error: `Máximo ${NOTE_MAX_LENGTH} caracteres.` }
  const result = await saveNote(who, sessionId, body, expectedUpdatedAt)
  if (result.ok) return result
  if (result.reason === 'changed') {
    return {
      ok: false,
      changed: true,
      error: 'La nota ha cambiado desde que la abriste. Recárgala para ver la última versión.',
    }
  }
  if (result.reason === 'not_found') return { ok: false, error: 'No encontramos la clase.' }
  return { ok: false, error: 'No se pudo guardar la nota. Inténtalo de nuevo.' }
}
