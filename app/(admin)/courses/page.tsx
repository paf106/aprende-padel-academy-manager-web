import { CoursesView } from './courses-view'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Cursos | AprendePadel' }

export default async function CoursesPage() {
  await requireModule('classes')
  return <CoursesView />
}
