import type { FilterDef } from '@/components/ds/filter-bar'
import { categoryLabels, levelLabels } from '@/lib/core/labels'
import { studentCategories, studentLevels } from '@/lib/core/types'
import { teacherName, type Club, type Teacher } from '@/lib/data/types'

/** The filters the list screens share: the same key, label and wording wherever they appear. */
export const clubFilter = (clubs: readonly Club[]): FilterDef => ({
  key: 'club',
  label: 'Sede',
  allLabel: 'Todas las sedes',
  options: clubs.map((c) => ({ value: c.id, label: c.name })),
})

export const teacherFilter = (teachers: readonly Teacher[]): FilterDef => ({
  key: 'teacher',
  label: 'Profesor',
  allLabel: 'Todos los profesores',
  options: teachers.filter((t) => t.active).map((t) => ({ value: t.id, label: teacherName(t) })),
})

export const categoryFilter = (): FilterDef => ({
  key: 'category',
  label: 'Categoría',
  allLabel: 'Todas las categorías',
  options: studentCategories.map((c) => ({ value: c, label: categoryLabels[c] })),
})

export const levelFilter = (): FilterDef => ({
  key: 'level',
  label: 'Nivel',
  allLabel: 'Todos los niveles',
  options: studentLevels.map((l) => ({ value: l, label: levelLabels[l] })),
})

/** Active or inactive. `activeLabel` takes the gender of the noun ("Activos", "Activas"); extra options go at the end. */
export const stateFilter = (
  activeLabel = 'Activos',
  extra: readonly { value: string; label: string }[] = [],
): FilterDef => ({
  key: 'state',
  label: 'Estado',
  allLabel: 'Todos los estados',
  options: [{ value: 'active', label: activeLabel }, { value: 'inactive', label: 'De baja' }, ...extra],
})

/** Whether an item passes the "state" filter: empty means all, otherwise active or inactive. */
export const matchesState = (value: string, active: boolean) => !value || (value === 'active') === active
