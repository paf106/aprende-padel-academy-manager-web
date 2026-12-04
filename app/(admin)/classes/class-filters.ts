import { categoryFilter, clubFilter, teacherFilter } from '@/components/crud/filters'
import type { FilterDef } from '@/components/ds/filter-bar'
import { classStatusLabels } from '@/lib/core/labels'
import { classStatuses } from '@/lib/core/types'
import type { Club, Teacher } from '@/lib/data/types'

/** The filters above the calendar: venue, teacher, state and category. */
export const classFilters = (clubs: readonly Club[], teachers: readonly Teacher[]): FilterDef[] => [
  clubFilter(clubs),
  teacherFilter(teachers),
  {
    key: 'status',
    label: 'Estado',
    allLabel: 'Todos los estados',
    options: classStatuses.map((s) => ({ value: s, label: classStatusLabels[s] })),
  },
  categoryFilter(),
]
