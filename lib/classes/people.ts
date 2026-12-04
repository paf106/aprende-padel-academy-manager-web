import { fullName, type Student, type Teacher } from '@/lib/data/types'

/** The active teachers of a venue: the ones a class, group or course there can have. */
export const teachersAtClub = (teachers: readonly Teacher[], clubId: string) =>
  teachers.filter((t) => t.active && t.clubIds.includes(clubId))

type Target = { category: string; clubId: string }

/**
 * The students to offer for a class, group or course, in sections so the likely ones come first: the same category
 * (at this venue, then at others), and last those of another category. A private class has no category to match.
 */
export function studentOptions(students: readonly Student[], target: Target, matchCategory = true) {
  return students
    .map((s) => ({
      value: s.id,
      label: fullName(s),
      section:
        matchCategory && s.category !== target.category
          ? 'Otra categoría'
          : s.clubId === target.clubId || s.extraClubIds.includes(target.clubId)
            ? 'De esta sede'
            : 'De otras sedes',
    }))
    .sort((a, b) => a.section.localeCompare(b.section))
}

/** The chosen students whose category is not the one of the class, group or course. */
export const studentsOfOtherCategory = (
  students: readonly Student[],
  chosen: readonly string[],
  category: string,
) => students.filter((s) => chosen.includes(s.id) && s.category !== category)
