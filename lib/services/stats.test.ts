import { describe, expect, it } from 'vitest'
import { seasonOf } from '@/lib/classes/group-sessions'

describe('season', () => {
  it('starts on 1 September of the year of the season', () => {
    expect(seasonOf('2026-11-17')).toEqual({ label: '2026/27', startsOn: '2026-09-01' })
    expect(seasonOf('2027-06-30')).toEqual({ label: '2026/27', startsOn: '2026-09-01' })
    expect(seasonOf('2027-09-01')).toEqual({ label: '2027/28', startsOn: '2027-09-01' })
    expect(seasonOf('2027-08-31')).toEqual({ label: '2026/27', startsOn: '2026-09-01' })
  })
})
