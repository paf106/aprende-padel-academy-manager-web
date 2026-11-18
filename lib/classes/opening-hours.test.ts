import { describe, expect, it } from 'vitest'
import { clubSchema, emptyClubInput } from '@/lib/classes/club-schema'
import {
  amenitiesSchema,
  formatRanges,
  isOpenAt,
  openingHoursSchema,
  weekdayOf,
} from '@/lib/classes/opening-hours'

const hours = {
  mon: [
    { open: '09:00', close: '14:00' },
    { open: '17:00', close: '23:00' },
  ],
  sun: [],
}

describe('opening hours', () => {
  it('finds the weekday of a date', () => {
    expect(weekdayOf('2026-11-16')).toBe('mon')
    expect(weekdayOf('2026-11-22')).toBe('sun')
  })
  it('knows when the venue is open, with a break and closed days', () => {
    expect(isOpenAt(hours, '2026-11-16', '10:00')).toBe(true)
    expect(isOpenAt(hours, '2026-11-16', '15:00')).toBe(false)
    expect(isOpenAt(hours, '2026-11-16', '23:00')).toBe(false)
    expect(isOpenAt(hours, '2026-11-22', '10:00')).toBe(false)
    expect(isOpenAt(hours, '2026-11-17', '10:00')).toBe(false)
  })
  it('validates ranges', () => {
    expect(openingHoursSchema.safeParse(hours).success).toBe(true)
    expect(openingHoursSchema.safeParse({ mon: [{ open: '14:00', close: '09:00' }] }).success).toBe(false)
    expect(
      openingHoursSchema.safeParse({
        mon: [
          { open: '09:00', close: '15:00' },
          { open: '14:00', close: '20:00' },
        ],
      }).success,
    ).toBe(false)
    expect(openingHoursSchema.safeParse({ mon: [{ open: '1', close: '2' }] }).success).toBe(false)
    const three = { open: '08:00', close: '09:00' }
    expect(openingHoursSchema.safeParse({ mon: [three, three, three] }).success).toBe(false)
  })
  it('accepts only known amenities, once each', () => {
    expect(amenitiesSchema.parse(['gym', 'gym', 'pool'])).toEqual(['gym', 'pool'])
    expect(amenitiesSchema.parse(['wifi', 'shop', 'lockers', 'changing_rooms'])).toHaveLength(4)
    expect(amenitiesSchema.safeParse(['sauna']).success).toBe(false)
  })
  it('writes the ranges', () => {
    expect(formatRanges(hours.mon)).toBe('09:00–14:00 y 17:00–23:00')
    expect(formatRanges([])).toBe('Cerrado')
  })
})

describe('club contact', () => {
  const base = { ...emptyClubInput, name: 'Pioz', address: 'Calle 1', city: 'Pioz' }
  it('accepts empty contact data and valid links', () => {
    expect(clubSchema.safeParse(base).success).toBe(true)
    expect(
      clubSchema.safeParse({
        ...base,
        phone: '+34 600 111 222',
        website: 'https://club.es',
        mapsUrl: 'https://maps.app.goo.gl/abc',
      }).success,
    ).toBe(true)
  })
  it('rejects odd phones, non https links and links that are not Google Maps', () => {
    expect(clubSchema.safeParse({ ...base, phone: 'llama' }).success).toBe(false)
    expect(clubSchema.safeParse({ ...base, website: 'http://club.es' }).success).toBe(false)
    expect(clubSchema.safeParse({ ...base, website: 'javascript:alert(1)' }).success).toBe(false)
    expect(clubSchema.safeParse({ ...base, mapsUrl: 'https://evil.example/maps' }).success).toBe(false)
  })
})
