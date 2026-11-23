import { localTodayInTimeZone } from '@/lib/core/dates'
import { ClassesView } from '@/app/(admin)/classes/classes-view'
import { classStatuses } from '@/lib/core/types'
import { oneOf } from '@/lib/core/url-state'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Clases | AprendePadel' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/
const id = (value: string | undefined) => (value && UUID.test(value) ? value : '')

type Search = {
  date?: string
  view?: string
  session?: string
  club?: string
  teacher?: string
  status?: string
  category?: string
}

export default async function ClassesPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule('classes')
  const today = localTodayInTimeZone('Europe/Madrid')
  const search = await searchParams
  return (
    <ClassesView
      today={today}
      initial={{
        date: search.date && DATE.test(search.date) ? search.date : undefined,
        view: oneOf(search.view, ['day', 'week', 'month', 'year'] as const),
        session: id(search.session) || undefined,
        club: id(search.club),
        teacher: id(search.teacher),
        status: oneOf(search.status, classStatuses) ?? '',
        category: oneOf(search.category, ['adult', 'child'] as const) ?? '',
      }}
    />
  )
}
