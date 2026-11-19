import { GroupsView } from '@/app/(admin)/groups/groups-view'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Grupos | AprendePadel' }

export default async function GroupsPage() {
  await requireModule('classes')
  return <GroupsView />
}
