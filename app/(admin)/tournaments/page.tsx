import { requireAdminOrg } from '@/lib/auth'
import { requireModule } from '@/lib/enabled-modules'
import { listTournaments } from '@/lib/tournaments/service'
import { nowLocal } from '@/lib/tournaments/rules'
import { TournamentsView } from './tournaments-view'

export const metadata = { title: 'Torneos | AprendePadel' }

export default async function TournamentsPage() {
  await requireModule('tournaments')
  const { organizationId } = await requireAdminOrg()
  const tournaments = await listTournaments(organizationId)
  return <TournamentsView tournaments={tournaments} now={nowLocal()} />
}
