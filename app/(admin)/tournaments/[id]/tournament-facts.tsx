import { Card } from '@/components/ds/card'
import { DetailList } from '@/components/ds/detail-list'
import { formatDate } from '@/lib/core/format'
import { formatMoney } from '@/lib/core/money'
import { dateRange } from '@/lib/tournaments/rules'
import type { TournamentWithEntries } from '@/lib/tournaments/types'

/** When, where, how many places and what it costs: the facts of a tournament next to its sign-ups. */
export function TournamentFacts({
  tournament,
  clubName,
  confirmed,
  spotsLeft,
}: {
  tournament: TournamentWithEntries
  clubName: string
  confirmed: number
  spotsLeft: number
}) {
  return (
    <Card className="p-5">
      <DetailList
        items={[
          ['Cuándo', `${dateRange(tournament)} · ${tournament.startTime}`],
          ['Sede', clubName],
          [
            'Plazas',
            `${confirmed} de ${tournament.maxParticipants}${spotsLeft > 0 ? ` · quedan ${spotsLeft}` : ' · completo'}`,
          ],
          ['Mínimo', `${tournament.minParticipants} personas`],
          ['Inscripción hasta', `${formatDate(tournament.deadlineDate)} a las ${tournament.deadlineTime}`],
          [
            'Precio',
            tournament.priceCents > 0
              ? `${formatMoney(tournament.priceCents)} (se paga en la sede)`
              : 'Gratis',
          ],
        ]}
      />
    </Card>
  )
}
