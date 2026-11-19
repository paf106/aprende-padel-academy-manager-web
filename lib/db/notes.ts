'use server'

import { requireAdmin } from '@/lib/auth'
import { countNotes, NOTE_MAX_LENGTH, readNote, saveNote, type SessionNote } from '@/lib/services/notes'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function admin() {
  const claims = await requireAdmin()
  const organizationId = claims.app_metadata?.organization_id
  if (typeof organizationId !== 'string') throw new Error('Tu usuario no pertenece a ninguna organización.')
  return {
    organizationId,
    userId: claims.sub as string,
    email: typeof claims.email === 'string' ? claims.email : '',
  }
}

export type NoteRead = { ok: true; note: SessionNote | null } | { ok: false; error: string }
export type NoteSave =
  { ok: true; note: SessionNote | null } | { ok: false; error: string; changed?: boolean }

export async function loadSessionNote(sessionId: string): Promise<NoteRead> {
  const who = await admin()
  if (!UUID.test(sessionId)) return { ok: false, error: 'La clase no es válida.' }
  try {
    return { ok: true, note: await readNote(who.organizationId, sessionId) }
  } catch (error) {
    console.error('load note failed', error)
    return { ok: false, error: 'No se pudo cargar la nota.' }
  }
}

/** `expectedUpdatedAt` is the version that was read (null when there was no note): a note that changed is not overwritten. */
export async function saveSessionNote(
  sessionId: string,
  body: string,
  expectedUpdatedAt: string | null,
): Promise<NoteSave> {
  const who = await admin()
  if (!UUID.test(sessionId)) return { ok: false, error: 'La clase no es válida.' }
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

/** How many of these classes have a note, to warn before deleting them. */
export async function countSessionNotes(sessionIds: string[]): Promise<number> {
  const who = await admin()
  const ids = sessionIds.filter((id) => UUID.test(id))
  try {
    return await countNotes(who.organizationId, ids)
  } catch (error) {
    console.error('count notes failed', error)
    return 0
  }
}
