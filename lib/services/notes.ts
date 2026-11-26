import { dbError } from '@/lib/core/db-error'
import { getSupabaseService } from '@/lib/supabase/service'

export const NOTE_MAX_LENGTH = 1000

export type SessionNote = { body: string; updatedAt: string; updatedBy: string | null }

export type SaveNoteResult =
  { ok: true; note: SessionNote | null } | { ok: false; reason: 'not_found' | 'changed' | 'failed' }

const toNote = (row: { body: string; updated_by_email: string | null; updated_at: string }): SessionNote => ({
  body: row.body,
  updatedAt: row.updated_at,
  updatedBy: row.updated_by_email,
})

const notes = () => getSupabaseService().schema('classes').from('session_notes')

/** The teacher of a class of the organization, or null when the class does not exist. */
export async function sessionTeacher(organizationId: string, sessionId: string) {
  const { data, error } = await getSupabaseService()
    .schema('classes')
    .from('sessions')
    .select('teacher_id')
    .eq('organization_id', organizationId)
    .eq('id', sessionId)
    .maybeSingle()
  if (error) throw dbError('read the teacher of a class', error)
  return data ? data.teacher_id : null
}

export async function readNote(organizationId: string, sessionId: string): Promise<SessionNote | null> {
  const { data, error } = await notes()
    .select('body, updated_by_email, updated_at')
    .eq('organization_id', organizationId)
    .eq('session_id', sessionId)
    .maybeSingle()
  if (error) throw dbError('read a class note', error)
  return data ? toNote(data) : null
}

/** How many of these classes have a note: used to warn before deleting classes. */
export async function countNotes(organizationId: string, sessionIds: readonly string[]) {
  if (sessionIds.length === 0) return 0
  let total = 0
  for (let i = 0; i < sessionIds.length; i += 200) {
    const { count, error } = await notes()
      .select('session_id', { count: 'exact', head: true })
      .eq('organization_id', organizationId)
      .in('session_id', sessionIds.slice(i, i + 200))
    if (error) throw dbError('count class notes', error)
    total += count ?? 0
  }
  return total
}

/**
 * Saves the note, or deletes it when the text is empty. `expectedUpdatedAt` is the version the caller read (null when it
 * read no note): if the note changed meanwhile nothing is written.
 */
export async function saveNote(
  who: { organizationId: string; userId: string; email: string },
  sessionId: string,
  body: string,
  expectedUpdatedAt: string | null,
): Promise<SaveNoteResult> {
  const { data, error } = await getSupabaseService().rpc('save_session_note', {
    p_org: who.organizationId,
    p_actor: who.userId,
    p_email: who.email,
    p_session: sessionId,
    p_body: body,
    // The generated types cannot say that an argument accepts null; the function does (null means "no note read").
    p_expected: expectedUpdatedAt as string,
  })
  if (error) {
    if (error.code === 'P0002') return { ok: false, reason: 'not_found' }
    if (error.code === 'P0001') return { ok: false, reason: 'changed' }
    console.error('save note failed', { code: error.code, message: error.message })
    return { ok: false, reason: 'failed' }
  }
  const row = (data as { body: string; updated_by_email: string | null; updated_at: string }[] | null)?.[0]
  return { ok: true, note: row ? toNote(row) : null }
}
