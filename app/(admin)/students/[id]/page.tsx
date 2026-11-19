import { localTodayInTimeZone } from '@/lib/core/dates'
import { StudentProfile } from './student-profile'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Alumno | AprendePadel' }

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('classes')
  const { id } = await params
  return <StudentProfile id={id} today={localTodayInTimeZone('Europe/Madrid')} />
}
