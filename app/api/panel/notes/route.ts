import { getCurrentClaims } from '@/lib/auth'
import { countNotes, readNote } from '@/lib/services/notes'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_IDS = 100

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })

/**
 * Reads for the panel: the note of one class (`?session=`) or how many of some classes have a note (`?count=a,b`).
 * They are plain GETs because server actions run one at a time and would wait behind a save in progress.
 */
export async function GET(request: Request) {
  const claims = await getCurrentClaims()
  const organizationId = claims?.app_metadata?.organization_id
  if (claims?.app_metadata?.role !== 'admin' || typeof organizationId !== 'string') {
    return json({ ok: false, error: 'No tienes permiso.' }, 401)
  }
  const params = new URL(request.url).searchParams
  try {
    const session = params.get('session')
    if (session !== null) {
      if (!UUID.test(session)) return json({ ok: false, error: 'La clase no es válida.' }, 400)
      return json({ ok: true, note: await readNote(organizationId, session) })
    }
    const count = params.get('count')
    if (count !== null) {
      const ids = count
        .split(',')
        .filter((id) => UUID.test(id))
        .slice(0, MAX_IDS)
      return json({ ok: true, count: ids.length === 0 ? 0 : await countNotes(organizationId, ids) })
    }
    return json({ ok: false, error: 'Falta el parámetro.' }, 400)
  } catch (error) {
    console.error('panel notes failed', error)
    return json({ ok: false, error: 'No se pudo cargar la nota.' }, 500)
  }
}
