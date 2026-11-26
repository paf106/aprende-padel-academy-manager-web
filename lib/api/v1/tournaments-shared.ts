import { z } from 'zod'
import type { ApiContext } from '@/lib/api/context'
import { ApiProblem, problems } from '@/lib/api/problem'
import { cents, isoDate, uuid } from '@/lib/api/v1/schemas'
import { nowLocal } from '@/lib/tournaments/rules'
import { clubInfoMap, getTournament, type Failure, type Who } from '@/lib/tournaments/service'
import { tournamentFormats, tournamentKinds } from '@/lib/tournaments/types'
import { tournamentView } from '@/lib/tournaments/views'

export const kind = z.enum(tournamentKinds)
export const status = z.enum(['open', 'cancelled'])

export const club = z.object({
  name: z.string(),
  address: z.string(),
  city: z.string(),
  photo: z.string(),
  color: z.string(),
})
export const tournament = z.object({
  id: uuid,
  title: z.string(),
  kind,
  format: z.enum(tournamentFormats),
  clubId: uuid,
  club,
  date: isoDate,
  startTime: z.string().describe('Hora local de la sede, HH:MM.'),
  endDate: isoDate.nullable().describe('Solo las ligas.'),
  deadlineDate: isoDate,
  deadlineTime: z.string(),
  registrationOpen: z.boolean().describe('Se puede apuntar y borrar sin pasar por la academia.'),
  priceCents: cents.describe('Informativo: se paga en la sede.'),
  currency: z.literal('EUR'),
  minParticipants: z.number().int(),
  maxParticipants: z.number().int(),
  confirmedCount: z.number().int().describe('Personas confirmadas (también en parejas).'),
  waitlistCount: z.number().int(),
  spotsLeft: z.number().int(),
  missingForMinimum: z.number().int(),
  poster: z.string(),
  rules: z.string(),
  status,
  cancelReason: z.string().nullable(),
  mine: z
    .array(
      z.object({
        entryId: uuid,
        playerId: uuid,
        studentId: uuid,
        status: z.enum(['confirmed', 'waitlist']),
        waitlistPosition: z.number().int().nullable(),
        partner: z.string().nullable(),
        seeking: z.boolean(),
      }),
    )
    .describe('Las inscripciones de quien pregunta (alumnos).'),
})

export function problemOf(failure: Failure): ApiProblem {
  switch (failure.code) {
    case 'not_found':
      return problems.notFound(failure.message, 'tournament_not_found')
    case 'club_not_found':
      return problems.validation([{ path: 'body.clubId', message: failure.message }])
    case 'student_not_found':
      return problems.validation([{ path: 'body.players', message: failure.message }])
    case 'invalid':
      return problems.validation([{ path: 'body', message: failure.message }])
    case 'cancelled':
      return problems.conflict('tournament_cancelled', failure.message)
    case 'already_enrolled':
      return problems.conflict('already_enrolled', failure.message)
    case 'cannot_pair':
      return problems.conflict('cannot_pair', failure.message)
    case 'has_entries':
      return problems.conflict('has_entries', failure.message)
    default:
      return new ApiProblem(500, 'save_failed', failure.message)
  }
}

export const requireModule = (ctx: ApiContext) => ctx.requireModule('tournaments')

export const who = (ctx: ApiContext): Who => ({
  organizationId: ctx.principal.organizationId,
  userId: ctx.principal.userId,
  email: ctx.principal.email,
})
export const isAdmin = (ctx: ApiContext) => ctx.principal.role === 'admin'
export const clock = () => nowLocal()

export async function memberSet(ctx: ApiContext) {
  return new Set(ctx.principal.role === 'student' ? (await ctx.ownStudents()).map((m) => m.id) : [])
}

export async function viewOf(ctx: ApiContext, id: string) {
  const [event, clubs, members] = await Promise.all([
    getTournament(ctx.principal.organizationId, id),
    clubInfoMap(ctx.principal.organizationId),
    memberSet(ctx),
  ])
  if (!event) throw problems.notFound('No encontramos el torneo.', 'tournament_not_found')
  return { event, members, view: tournamentView(event, clubs.get(event.clubId), clock(), members) }
}

export const sortKey = (t: { date: string; startTime: string; id: string }) =>
  `${t.date}T${t.startTime}#${t.id}`
