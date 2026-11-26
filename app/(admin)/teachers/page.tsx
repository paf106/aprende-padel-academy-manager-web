import { todayInOrg } from '@/lib/core/dates'
import { TeachersView } from './teachers-view'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Profesores | AprendePadel' }

export default async function TeachersPage() {
  await requireModule('classes')
  return <TeachersView today={todayInOrg()} />
}
