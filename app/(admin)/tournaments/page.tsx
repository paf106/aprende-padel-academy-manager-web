import { notFound } from 'next/navigation'
import { getCurrentClaims } from '@/lib/auth'
import { requireModule } from '@/lib/enabled-modules'
import { listTournaments } from '@/lib/tournaments/service'
import { nowLocal } from '@/lib/tournaments/rules'
import { TournamentsView } from './tournaments-view'

export const metadata = { title: 'Torneos | AprendePadel' }

export default async function TournamentsPage() {
  await requireModule('tournaments')
  const claims = await getCurrentClaims()
  const organizationId = claims?.app_metadata?.organization_id
  if (typeof organizationId !== 'string') notFound()
  const tournaments = await listTournaments(organizationId)
  return <TournamentsView tournaments={tournaments} now={nowLocal()} />
}
