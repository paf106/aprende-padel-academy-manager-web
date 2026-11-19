import { StudentsView } from '@/app/(admin)/students/students-view'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Alumnos | AprendePadel' }

export default async function StudentsPage() {
  await requireModule('classes')
  return <StudentsView />
}
