import { localTodayInTimeZone } from '@/lib/core/dates'
import { TeacherProfile } from './teacher-profile'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Profesor | AprendePadel' }

export default async function TeacherPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('classes')
  const { id } = await params
  return <TeacherProfile id={id} today={localTodayInTimeZone('Europe/Madrid')} />
}
