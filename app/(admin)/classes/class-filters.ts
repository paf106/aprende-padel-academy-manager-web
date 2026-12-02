import type { FilterDef } from '@/components/ds/filter-bar'
import { classStatuses } from '@/lib/core/types'
import { categoryLabels, classStatusLabels } from '@/lib/core/labels'

type Named = { id: string; name: string }

/** The filters above the calendar: venue, teacher, state and category. */
export function classFilters(
  clubs: readonly Named[],
  teachers: readonly { id: string; label: string }[],
): FilterDef[] {
  return [
    {
      key: 'club',
      label: 'Sede',
      allLabel: 'Todas las sedes',
      options: clubs.map((c) => ({ value: c.id, label: c.name })),
    },
    {
      key: 'teacher',
      label: 'Profesor',
      allLabel: 'Todos los profesores',
      options: teachers.map((t) => ({ value: t.id, label: t.label })),
    },
    {
      key: 'status',
      label: 'Estado',
      allLabel: 'Todos los estados',
      options: classStatuses.map((s) => ({ value: s, label: classStatusLabels[s] })),
    },
    {
      key: 'category',
      label: 'Categoría',
      allLabel: 'Todas las categorías',
      options: [
        { value: 'adult', label: categoryLabels.adult },
        { value: 'child', label: categoryLabels.child },
      ],
    },
  ]
}
