import { describe, expect, it } from 'vitest'
import { attendanceOf, sessionTitle, slotsOverlap } from '@/lib/classes/sessions'

describe('slotsOverlap', () => {
  const base = { date: '2026-10-26', start: '19:00', duration: 60 }
  it('detects overlapping slots', () => {
    expect(slotsOverlap(base, { ...base, start: '19:30' })).toBe(true)
    expect(slotsOverlap(base, { ...base, start: '18:30', duration: 90 })).toBe(true)
  })
  it('allows back-to-back classes and different days', () => {
    expect(slotsOverlap(base, { ...base, start: '20:00' })).toBe(false)
    expect(slotsOverlap(base, { ...base, date: '2026-10-27' })).toBe(false)
  })
})

describe('attendanceOf', () => {
  it('is what was marked, and nobody is present until somebody says so', () => {
    expect(attendanceOf({ attendance: { a: 'present', b: 'absent' } }, 'a')).toBe('present')
    expect(attendanceOf({ attendance: { a: 'present', b: 'absent' } }, 'b')).toBe('absent')
    expect(attendanceOf({ attendance: { a: 'present' } }, 'c')).toBe('unmarked')
    expect(attendanceOf({}, 'a')).toBe('unmarked')
  })
})

describe('sessionTitle', () => {
  const names = {
    groups: [{ id: 'g1', name: 'Adultos M 20-21' }],
    courses: [{ id: 'c1', name: 'Intensivo' }],
  }
  it('names a private class, a course, a group and a free class the same way everywhere', () => {
    expect(sessionTitle({ kind: 'private', groupId: '' }, names)).toBe('Clase particular')
    expect(sessionTitle({ courseId: 'c1', groupId: '' }, names)).toBe('Intensivo')
    expect(sessionTitle({ groupId: 'g1' }, names)).toBe('Adultos M 20-21')
    expect(sessionTitle({ groupId: '' }, names)).toBe('Clase libre')
  })
  it('does not break when the group or the course was deleted', () => {
    expect(sessionTitle({ groupId: 'gone' }, names)).toBe('Grupo')
    expect(sessionTitle({ courseId: 'gone', groupId: '' }, names)).toBe('Curso')
  })
})
