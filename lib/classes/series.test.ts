import { describe, expect, it } from 'vitest'
import { sessionsInScope, weeklyDates } from '@/lib/classes/series'
import type { Session } from '@/lib/data/types'

describe('weeklyDates', () => {
  it('repeats every week until the end date, inclusive', () => {
    expect(weeklyDates('2026-11-02', '2026-11-23')).toEqual([
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
    ])
  })
  it('is a single date when the season already ended', () => {
    expect(weeklyDates('2026-11-02', '2026-10-01')).toEqual(['2026-11-02'])
  })
  it('skips closed days but keeps the first date', () => {
    expect(weeklyDates('2026-11-02', '2026-11-23', ['2026-11-02', '2026-11-16'])).toEqual([
      '2026-11-02',
      '2026-11-09',
      '2026-11-23',
    ])
  })
})

describe('sessionsInScope', () => {
  const make = (id: string, date: string, seriesId?: string) =>
    ({
      id,
      date,
      seriesId,
      groupId: '',
      clubId: '',
      teacherId: '',
      start: '19:00',
      duration: 60,
      category: 'adult',
      status: 'pending',
      studentIds: [],
    }) as Session
  const all = [
    make('a', '2026-11-02', 's1'),
    make('b', '2026-11-09', 's1'),
    make('c', '2026-11-16', 's1'),
    make('d', '2026-11-09', 's2'),
  ]
  it('is the class alone, or this one and the following ones of its own series only', () => {
    expect(sessionsInScope(all, all[1], 'one').map((s) => s.id)).toEqual(['b'])
    expect(sessionsInScope(all, all[1], 'following').map((s) => s.id)).toEqual(['b', 'c'])
  })
  it('is the class alone when it belongs to no series', () => {
    const loose = make('x', '2026-11-09')
    expect(sessionsInScope([...all, loose], loose, 'following')).toEqual([loose])
  })
})
