import { localTodayInTimeZone } from '@/lib/core/dates'
import { ClassesView } from '@/app/(admin)/classes/classes-view'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Clases | AprendePadel' }

export default async function ClassesPage() {
  await requireModule('classes')
  const today = localTodayInTimeZone('Europe/Madrid')
  return <ClassesView today={today} />
}
