import { describe, expect, it } from 'vitest'
import { counts, defaultDeadline, isPast, registrationOpen, waitlistPosition } from '@/lib/tournaments/rules'
import { emptyTournamentInput, tournamentSchema, validateMerged } from '@/lib/tournaments/schema'
import type { EntryRecord } from '@/lib/tournaments/types'

const player = (id: string) => ({
  id,
  slot: 1 as const,
  studentId: id,
  name: id,
  firstName: id,
  accountId: null,
  phone: '',
  guest: false,
})
const entry = (
  id: string,
  status: EntryRecord['status'],
  people: number,
  createdAt = '2026-11-01T10:00:00Z',
): EntryRecord => ({
  id,
  status,
  createdAt,
  players: Array.from({ length: people }, (_, i) => player(`${id}-${i}`)),
})

const valid = {
  ...emptyTournamentInput,
  clubId: '3c7a1c4e-2a4b-4f64-8a3e-1d6d6a1b9c11',
  title: 'Pozo de diciembre',
  date: '2026-12-20',
  deadlineDate: '2026-12-19',
}

describe('the sign-up deadline', () => {
  it('proposes the evening before at 20:00', () => {
    expect(defaultDeadline('2026-12-20')).toEqual({ deadlineDate: '2026-12-19', deadlineTime: '20:00' })
    expect(defaultDeadline('2026-01-01')).toEqual({ deadlineDate: '2025-12-31', deadlineTime: '20:00' })
  })

  it('is open until the deadline and closes after it', () => {
    const event = {
      status: 'open' as const,
      date: '2026-12-20',
      deadlineDate: '2026-12-19',
      deadlineTime: '20:00',
    }
    expect(registrationOpen(event, { date: '2026-12-10', time: '23:59' })).toBe(true)
    expect(registrationOpen(event, { date: '2026-12-19', time: '19:59' })).toBe(true)
    expect(registrationOpen(event, { date: '2026-12-19', time: '20:00' })).toBe(false)
    expect(registrationOpen(event, { date: '2026-12-20', time: '08:00' })).toBe(false)
  })

  it('is closed when the tournament is cancelled or has passed', () => {
    const event = {
      status: 'cancelled' as const,
      date: '2026-12-20',
      deadlineDate: '2026-12-19',
      deadlineTime: '20:00',
    }
    expect(registrationOpen(event, { date: '2026-12-01', time: '10:00' })).toBe(false)
    expect(registrationOpen({ ...event, status: 'open' }, { date: '2027-01-01', time: '10:00' })).toBe(false)
  })

  it('knows when a league has ended', () => {
    expect(isPast({ date: '2026-11-01', endDate: '2026-12-15' }, '2026-12-01')).toBe(false)
    expect(isPast({ date: '2026-11-01', endDate: '2026-12-15' }, '2026-12-16')).toBe(true)
    expect(isPast({ date: '2026-11-01', endDate: null }, '2026-11-02')).toBe(true)
  })
})

describe('places', () => {
  const event = { minParticipants: 4, maxParticipants: 6 }
  const entries = [
    entry('a', 'confirmed', 2),
    entry('b', 'confirmed', 1),
    entry('c', 'waitlist', 2),
    entry('d', 'waitlist', 1),
  ]

  it('counts people, not entries, and what is left', () => {
    expect(counts(event, entries)).toEqual({
      confirmed: 3,
      waitlist: 2,
      spotsLeft: 3,
      missingForMinimum: 1,
      seekingPartner: 2,
    })
  })

  it('numbers the waiting list by order of arrival', () => {
    const waiting = [
      entry('x', 'waitlist', 1, '2026-11-02T10:00:00Z'),
      entry('y', 'waitlist', 1, '2026-11-01T10:00:00Z'),
    ]
    expect(waitlistPosition(waiting, 'y')).toBe(1)
    expect(waitlistPosition(waiting, 'x')).toBe(2)
    expect(waitlistPosition([entry('z', 'confirmed', 1)], 'z')).toBeNull()
  })
})

describe('the tournament form', () => {
  it('accepts a valid pozo', () => expect(tournamentSchema.safeParse(valid).success).toBe(true))

  it('only lets leagues last several days, and makes them say when they end', () => {
    expect(tournamentSchema.safeParse({ ...valid, endDate: '2026-12-22' }).success).toBe(false)
    expect(tournamentSchema.safeParse({ ...valid, kind: 'league' }).success).toBe(false)
    expect(tournamentSchema.safeParse({ ...valid, kind: 'league', endDate: '2026-12-10' }).success).toBe(
      false,
    )
    expect(tournamentSchema.safeParse({ ...valid, kind: 'league', endDate: '2027-02-20' }).success).toBe(true)
  })

  it('checks the minimum against the maximum, and the deadline against the start', () => {
    expect(tournamentSchema.safeParse({ ...valid, minParticipants: 20, maxParticipants: 8 }).success).toBe(
      false,
    )
    expect(tournamentSchema.safeParse({ ...valid, deadlineDate: '2026-12-21' }).success).toBe(false)
    expect(
      tournamentSchema.safeParse({ ...valid, deadlineDate: '2026-12-20', deadlineTime: '19:00' }).success,
    ).toBe(false)
    expect(
      tournamentSchema.safeParse({ ...valid, deadlineDate: '2026-12-20', deadlineTime: '17:00' }).success,
    ).toBe(true)
  })

  it('needs two places for pairs and rejects odd inputs', () => {
    expect(tournamentSchema.safeParse({ ...valid, maxParticipants: 1, minParticipants: 0 }).success).toBe(
      false,
    )
    expect(tournamentSchema.safeParse({ ...valid, priceCents: -1 }).success).toBe(false)
    expect(tournamentSchema.safeParse({ ...valid, startTime: '25:00' }).success).toBe(false)
    expect(tournamentSchema.safeParse({ ...valid, poster: 'javascript:alert(1)' }).success).toBe(false)
    expect(tournamentSchema.safeParse({ ...valid, poster: 'https://x.test/a.webp' }).success).toBe(false)
    expect(
      tournamentSchema.safeParse({
        ...valid,
        poster: 'https://p.supabase.co/storage/v1/object/public/tournament-posters/org/a.webp',
      }).success,
    ).toBe(true)
  })

  it('validates a patch together with the rest of the tournament', () => {
    expect(validateMerged(valid, { maxParticipants: 12 }).success).toBe(true)
    expect(validateMerged(valid, { date: '2026-12-10' }).success).toBe(false)
  })
})
