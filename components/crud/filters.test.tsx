import { describe, expect, it } from 'vitest'
import { categoryFilter, clubFilter, matchesState, stateFilter, teacherFilter } from './filters'

describe('shared list filters', () => {
  it('say the same thing on every screen', () => {
    const clubs = [{ id: 'c1', name: 'Pioz' }] as never
    expect(clubFilter(clubs)).toEqual({
      key: 'club',
      label: 'Sede',
      allLabel: 'Todas las sedes',
      options: [{ value: 'c1', label: 'Pioz' }],
    })
    expect(categoryFilter().options.map((o) => o.label)).toEqual(['Adultos', 'Niños'])
  })

  it('offer only active teachers', () => {
    const teachers = [
      { id: 't1', firstName: 'Ana', lastName: '', active: true },
      { id: 't2', firstName: 'Beto', lastName: '', active: false },
    ] as never
    expect(teacherFilter(teachers).options).toEqual([{ value: 't1', label: 'Ana' }])
  })

  it('takes the gender of the noun for "active" and keeps extra options last', () => {
    expect(stateFilter('Activas').options[0].label).toBe('Activas')
    const withReview = stateFilter('Activos', [{ value: 'review', label: 'Datos por completar' }])
    expect(withReview.options.map((o) => o.value)).toEqual(['active', 'inactive', 'review'])
  })

  it('matches the state: empty means all, otherwise active or inactive', () => {
    expect(matchesState('', true)).toBe(true)
    expect(matchesState('', false)).toBe(true)
    expect(matchesState('active', true)).toBe(true)
    expect(matchesState('active', false)).toBe(false)
    expect(matchesState('inactive', false)).toBe(true)
  })
})
