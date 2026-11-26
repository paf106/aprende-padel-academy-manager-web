import { formatDate } from '@/lib/core/format'
import { formatMoney } from '@/lib/core/money'

export function deleteDescription(
  sessions: readonly { id: string; date: string; start: string }[],
  charges: readonly { sessionId?: string; amountCents: number }[],
) {
  if (sessions.length === 0) return ''
  const ids = new Set(sessions.map((s) => s.id))
  const linked = charges.filter((c) => c.sessionId && ids.has(c.sessionId))
  const day = (date: string) => formatDate(date)
  const what =
    sessions.length === 1
      ? `la clase del ${day(sessions[0].date)} a las ${sessions[0].start}`
      : `${sessions.length} clases, del ${day(sessions[0].date)} al ${day(sessions[sessions.length - 1].date)}`
  const extra = linked.length
    ? ` y se quitarán ${linked.length} ${linked.length === 1 ? 'cargo' : 'cargos'} (${formatMoney(linked.reduce((sum, c) => sum + c.amountCents, 0))})`
    : ''
  return `Se eliminar${sessions.length === 1 ? 'á' : 'án'} ${what}${extra}. No se puede deshacer.`
}

export function removeText(
  session:
    | { date: string; guests?: Record<string, 'drop_in'>; kind?: 'group' | 'private'; courseId?: string }
    | undefined,
  studentId: string | undefined,
  scope: 'one' | 'following',
  following: 'series' | 'group' | null,
  info: { label: (id: string) => string; dropInCents: number },
) {
  if (!session || !studentId) return ''
  const name = info.label(studentId)
  const day = formatDate(session.date)
  if (scope === 'following' && following === 'group') {
    return `${name} saldrá del grupo desde la clase del ${day}. Las clases anteriores no cambian y se le dejará de cobrar desde esa fecha.`
  }
  if (scope === 'following') {
    return `${name} se quitará de la clase del ${day} y de las siguientes de la repetición, con sus cargos.`
  }
  if (session.guests?.[studentId]) {
    return `Se quitará a ${name} de la clase del ${day} y se borrará su cargo de ${formatMoney(info.dropInCents)}.`
  }
  if (session.kind === 'private') {
    return `Se quitará a ${name} de la clase particular del ${day}. Se recalcula el precio de la otra persona.`
  }
  if (session.courseId) {
    return `Se quitará a ${name} de la clase del ${day}. El curso se paga una vez, así que el precio no cambia; para desinscribirlo, edita el curso.`
  }
  return `Se quitará a ${name} de la clase del ${day}. Ese mes se le cobrará una clase menos.`
}
