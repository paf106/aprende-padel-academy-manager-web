import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { requireModule } from '@/lib/enabled-modules'
import { nowLocal } from '@/lib/tournaments/rules'
import { getTournament } from '@/lib/tournaments/service'
import { TournamentDetail } from './tournament-detail'
import { isUuid } from '@/lib/core/uuid'

export const metadata = { title: 'Torneo | AprendePadel' }

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('tournaments')
  const { id } = await params
  const claims = await requireAdmin()
  const organizationId = claims?.app_metadata?.organization_id
  if (typeof organizationId !== 'string' || !isUuid(id)) notFound()
  const tournament = await getTournament(organizationId, id)
  if (!tournament) notFound()
  return <TournamentDetail tournament={tournament} now={nowLocal()} />
}
