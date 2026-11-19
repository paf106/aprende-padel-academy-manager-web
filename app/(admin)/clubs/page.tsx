import { ClubsView } from '@/app/(admin)/clubs/clubs-view'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Sedes | AprendePadel' }

export default async function ClubsPage() {
  await requireModule('classes')
  return <ClubsView />
}
