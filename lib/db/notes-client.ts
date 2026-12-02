import type { SessionNote } from '@/lib/services/notes'

export type NoteRead = { ok: true; note: SessionNote | null } | { ok: false; error: string }

/** The note of a class, read with a GET (see app/api/panel/notes). */
export async function fetchSessionNote(sessionId: string): Promise<NoteRead> {
  try {
    const response = await fetch(`/api/panel/notes?session=${encodeURIComponent(sessionId)}`, {
      cache: 'no-store',
    })
    const body = (await response.json()) as NoteRead
    return body
  } catch {
    return { ok: false, error: 'No se pudo cargar la nota. Comprueba tu conexión.' }
  }
}

/** How many of these classes have a note; null when it could not be checked (not the same as none). */
export async function fetchNoteCount(sessionIds: readonly string[]): Promise<number | null> {
  try {
    const response = await fetch(`/api/panel/notes?count=${sessionIds.join(',')}`, { cache: 'no-store' })
    const body = (await response.json()) as { ok: boolean; count?: number }
    return body.ok ? (body.count ?? 0) : null
  } catch {
    return null
  }
}
