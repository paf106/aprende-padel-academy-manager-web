import { weekdayNames } from '@/lib/core/labels'
import { z } from 'zod'

export const amenityIds = [
  'free_parking',
  'changing_rooms',
  'showers',
  'lockers',
  'cafe',
  'shop',
  'racket_rental',
  'wifi',
  'football7',
  'tennis',
  'pool',
  'gym',
] as const
export type Amenity = (typeof amenityIds)[number]

export const amenityLabels: Record<Amenity, string> = {
  free_parking: 'Parking gratuito',
  changing_rooms: 'Vestuarios',
  showers: 'Duchas',
  lockers: 'Taquillas',
  cafe: 'Cafetería / bar',
  shop: 'Tienda',
  racket_rental: 'Alquiler de palas',
  wifi: 'Wifi',
  football7: 'Fútbol 7',
  tennis: 'Tenis',
  pool: 'Piscina',
  gym: 'Gimnasio',
}

export const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof weekdays)[number]
export const weekdayLabels: Record<Weekday, string> = Object.fromEntries(
  weekdays.map((day, index) => [day, weekdayNames[index]]),
) as Record<Weekday, string>

export type TimeRange = { open: string; close: string }
/** A missing day, or one with no ranges, is closed. */
export type OpeningHours = Partial<Record<Weekday, TimeRange[]>>

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora no válida (HH:MM)')
const range = z.object({ open: time, close: time })

const dayRanges = z
  .array(range)
  .max(2, 'Máximo 2 tramos al día')
  .superRefine((ranges, ctx) => {
    for (const r of ranges) {
      if (r.open >= r.close)
        ctx.addIssue({ code: 'custom', message: 'La apertura debe ser anterior al cierre' })
    }
    if (ranges.length === 2 && ranges[0].close > ranges[1].open) {
      ctx.addIssue({ code: 'custom', message: 'Los tramos no pueden solaparse y van en orden' })
    }
  })

export const amenitiesSchema = z.array(z.enum(amenityIds)).transform((list) => [...new Set(list)])
export const openingHoursSchema = z.object({
  mon: dayRanges.optional(),
  tue: dayRanges.optional(),
  wed: dayRanges.optional(),
  thu: dayRanges.optional(),
  fri: dayRanges.optional(),
  sat: dayRanges.optional(),
  sun: dayRanges.optional(),
})

/** Weekday of an ISO date (YYYY-MM-DD). */
export const weekdayOf = (date: string): Weekday =>
  weekdays[(new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7]

/** Whether the venue is open at the given local date and time (HH:MM). */
export function isOpenAt(hours: OpeningHours, date: string, hhmm: string) {
  return (hours[weekdayOf(date)] ?? []).some((r) => r.open <= hhmm && hhmm < r.close)
}

export const formatRanges = (ranges: TimeRange[] | undefined) =>
  ranges && ranges.length > 0 ? ranges.map((r) => `${r.open}–${r.close}`).join(' y ') : 'Cerrado'
