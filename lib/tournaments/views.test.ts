import { describe, expect, it } from 'vitest'
import { pairCandidates, tournamentState } from '@/lib/tournaments/rules'
import { adminEntries, publicEntries, tournamentView } from '@/lib/tournaments/views'
import type { EntryRecord, PlayerRecord, TournamentWithEntries } from '@/lib/tournaments/types'

const player = (id: string, studentId: string | null, name: string): PlayerRecord => ({
  id,
  slot: 1,
  studentId,
  name,
  firstName: name.split(' ')[0],
  accountId: null,
  phone: `600-${id}`,
  guest: studentId === null,
})
const entry = (
  id: string,
  status: EntryRecord['status'],
  createdAt: string,
  players: PlayerRecord[],
): EntryRecord => ({
  id,
  status,
  createdAt,
  players,
})

const event = {
  id: 't1',
  clubId: 'c1',
  kind: 'tournament',
  format: 'pairs',
  title: 'Torneo',
  rules: '',
  date: '2026-12-20',
  startTime: '10:00',
  endDate: null,
  deadlineDate: '2026-12-15',
  deadlineTime: '23:59',
  priceCents: 0,
  minParticipants: 2,
  maxParticipants: 4,
  poster: '',
  status: 'open',
  cancelReason: null,
  entries: [
    entry('e1', 'confirmed', '2026-12-01T10:00:00Z', [
      player('p1', 's1', 'Ana Ruiz Pérez'),
      player('p2', 's2', 'Luis Gómez Díaz'),
    ]),
    entry('e2', 'waitlist', '2026-12-01T09:00:00Z', [player('p3', null, 'Eva Invitada')]),
  ],
} as TournamentWithEntries

describe('tournament views and privacy', () => {
  it('students only see first names and the ids of their own players', () => {
    const list = publicEntries(event, new Set(['s1']))
    const text = JSON.stringify(list)
    expect(text).not.toContain('Ruiz')
    expect(text).not.toContain('600-')
    const [first] = list
    expect(first.players[0]).toEqual({ firstName: 'Ana', mine: true, id: 'p1' })
    expect(first.players[1]).toEqual({ firstName: 'Luis', mine: false })
  })

  it('puts the confirmed entries before the waiting list, whatever their age', () => {
    expect(publicEntries(event, new Set()).map((e) => e.id)).toEqual(['e1', 'e2'])
  })

  it('the admin sees full names, phones and guests', () => {
    const [first, second] = adminEntries(event)
    expect(first.players[0]).toMatchObject({ name: 'Ana Ruiz Pérez', phone: '600-p1', guest: false })
    expect(second.players[0]).toMatchObject({ guest: true })
  })

  it('"mine" lists only the sign-ups of the asking family, with the partner first name', () => {
    const view = tournamentView(event, undefined, { date: '2026-12-02', time: '10:00' }, new Set(['s2']))
    expect(view.mine).toHaveLength(1)
    expect(view.mine[0]).toMatchObject({ playerId: 'p2', partner: 'Ana', seeking: false })
    expect(tournamentView(event, undefined, { date: '2026-12-02', time: '10:00' }).mine).toEqual([])
  })
})

describe('tournament life and pairing', () => {
  const later = { date: '2026-12-02', time: '10:00' }
  it('says where a tournament is in its life', () => {
    expect(tournamentState(event, later).label).toBe('Inscripción abierta')
    expect(tournamentState(event, { date: '2026-12-16', time: '10:00' }).label).toBe('Inscripción cerrada')
    expect(tournamentState(event, { date: '2026-12-21', time: '10:00' }).label).toBe('Finalizado')
    expect(tournamentState({ ...event, status: 'cancelled' }, later).label).toBe('Cancelado')
  })
  it('offers as partners only the entries of the same list that are also looking', () => {
    const seeking = (id: string, status: 'confirmed' | 'waitlist') =>
      entry(id, status, '2026-12-01T10:00:00Z', [player(`p-${id}`, null, `Guest ${id}`)])
    const full = {
      ...event,
      entries: [
        seeking('a', 'confirmed'),
        seeking('b', 'confirmed'),
        seeking('c', 'waitlist'),
        event.entries[0],
      ],
    } as TournamentWithEntries
    expect(pairCandidates(full, full.entries[0]).map((e) => e.id)).toEqual(['b'])
  })
})
