import { describe, expect, it } from 'vitest'
import { studentOptions, studentsOfOtherCategory, teachersAtClub } from '@/lib/classes/people'
import type { Student, Teacher } from '@/lib/data/types'

const student = (id: string, category: string, clubId: string, extraClubIds: string[] = []) =>
  ({ id, firstName: id, lastName: '', category, clubId, extraClubIds, active: true }) as unknown as Student
const teacher = (id: string, clubIds: string[], active = true) =>
  ({ id, clubIds, active }) as unknown as Teacher

describe('class people', () => {
  it('offers the active teachers of the venue only', () => {
    const list = [teacher('a', ['c1']), teacher('b', ['c2']), teacher('c', ['c1'], false)]
    expect(teachersAtClub(list, 'c1').map((t) => t.id)).toEqual(['a'])
  })

  it('sections the students: this venue, other venues, another category', () => {
    const list = [
      student('far', 'adult', 'c2'),
      student('kid', 'child', 'c1'),
      student('near', 'adult', 'c1'),
    ]
    const options = studentOptions(list, { category: 'adult', clubId: 'c1' })
    expect(options.map((o) => [o.value, o.section])).toEqual([
      ['near', 'De esta sede'],
      ['far', 'De otras sedes'],
      ['kid', 'Otra categoría'],
    ])
  })

  it('does not compare categories for a private class', () => {
    const options = studentOptions(
      [student('kid', 'child', 'c1')],
      { category: 'adult', clubId: 'c1' },
      false,
    )
    expect(options[0].section).toBe('De esta sede')
  })

  it('lists the chosen students of another category', () => {
    const list = [student('a', 'adult', 'c1'), student('k', 'child', 'c1')]
    expect(studentsOfOtherCategory(list, ['a', 'k'], 'adult').map((s) => s.id)).toEqual(['k'])
  })
})
