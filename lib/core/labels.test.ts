import { describe, expect, it } from 'vitest'
import { attendanceLabels, weekdayNames } from './labels'

describe('attendance wording', () => {
  it('uses the same verb for both answers', () => {
    expect(attendanceLabels.present).toBe('Asiste')
    expect(attendanceLabels.absent).toBe('No asiste')
  })
})

describe('weekday names', () => {
  it('are written once and shared by the options, the opening hours and the profiles', async () => {
    const { WEEKDAY_OPTIONS } = await import('@/lib/classes/weekdays')
    const { weekdayLabels } = await import('@/lib/classes/opening-hours')
    expect(weekdayNames).toHaveLength(7)
    expect(WEEKDAY_OPTIONS.map((o) => o.label)).toEqual([...weekdayNames])
    expect(WEEKDAY_OPTIONS[0]).toEqual({ value: '1', label: 'Lunes' })
    expect(weekdayLabels.mon).toBe('Lunes')
    expect(weekdayLabels.sun).toBe('Domingo')
  })
})
