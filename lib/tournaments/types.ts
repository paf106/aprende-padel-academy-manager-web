export const tournamentKinds = ['tournament', 'pozo', 'americano', 'league'] as const
export type TournamentKind = (typeof tournamentKinds)[number]
export const tournamentFormats = ['individual', 'pairs'] as const
export type TournamentFormat = (typeof tournamentFormats)[number]
export type TournamentStatus = 'open' | 'cancelled'
export type EntryStatus = 'confirmed' | 'waitlist'

export const kindLabels: Record<TournamentKind, string> = {
  tournament: 'Torneo',
  pozo: 'Pozo',
  americano: 'Americano',
  league: 'Liga',
}
export const formatLabels: Record<TournamentFormat, string> = {
  individual: 'Individual',
  pairs: 'Por parejas',
}
export const entryStatusLabels: Record<EntryStatus, string> = {
  confirmed: 'Confirmado',
  waitlist: 'En lista de espera',
}

/** What is stored of a tournament, with dates and times in the local time of the venue. */
export type TournamentEvent = {
  id: string
  clubId: string
  kind: TournamentKind
  format: TournamentFormat
  title: string
  rules: string
  date: string
  startTime: string
  endDate: string | null
  deadlineDate: string
  deadlineTime: string
  priceCents: number
  minParticipants: number
  maxParticipants: number
  poster: string
  status: TournamentStatus
  cancelReason: string | null
}

export type PlayerRecord = {
  id: string
  slot: 1 | 2
  studentId: string | null
  /** The name to show: the student's, or the one written for a person from outside. */
  name: string
  firstName: string
  accountId: string | null
  phone: string
  guest: boolean
}

export type EntryRecord = {
  id: string
  status: EntryStatus
  createdAt: string
  players: PlayerRecord[]
}

export type TournamentWithEntries = TournamentEvent & { entries: EntryRecord[] }
