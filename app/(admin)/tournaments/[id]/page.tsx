import { notFound } from 'next/navigation'
import { getCurrentClaims } from '@/lib/auth'
import { requireModule } from '@/lib/enabled-modules'
import { nowLocal } from '@/lib/tournaments/rules'
import { getTournament } from '@/lib/tournaments/service'
import { TournamentDetail } from './tournament-detail'

export const metadata = { title: 'Torneo | AprendePadel' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('tournaments')
  const { id } = await params
  const claims = await getCurrentClaims()
  const organizationId = claims?.app_metadata?.organization_id
  if (typeof organizationId !== 'string' || !UUID.test(id)) notFound()
  const tournament = await getTournament(organizationId, id)
  if (!tournament) notFound()
  return <TournamentDetail tournament={tournament} now={nowLocal()} />
}
