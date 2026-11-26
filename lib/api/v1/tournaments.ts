import { z } from 'zod'
import { defineRoute, created, noContent, ok } from '@/lib/api/define'
import type { ApiContext } from '@/lib/api/context'
import { paginate, pageQuery } from '@/lib/api/pagination'
import { ApiProblem, problems, type FieldError } from '@/lib/api/problem'
import { cents, idParam, isoDate, pageOf, uuid } from '@/lib/api/v1/schemas'
import { nowLocal, registrationOpen } from '@/lib/tournaments/rules'
import {
  playerInput,
  tournamentPatchSchema,
  tournamentSchema,
  validateMerged,
} from '@/lib/tournaments/schema'
import {
  clubInfoMap,
  createTournament,
  deleteTournament,
  enroll,
  getTournament,
  inputOf,
  listTournaments,
  pairEntries,
  removeEntry,
  removePlayer,
  searchStudents,
  setEntryStatus,
  setTournamentStatus,
  updateTournament,
  type Failure,
  type Who,
} from '@/lib/tournaments/service'
import { tournamentFormats, tournamentKinds } from '@/lib/tournaments/types'
import { adminEntries, publicEntries, tournamentView } from '@/lib/tournaments/views'

const kind = z.enum(tournamentKinds)
const status = z.enum(['open', 'cancelled'])

const club = z.object({
  name: z.string(),
  address: z.string(),
  city: z.string(),
  photo: z.string(),
  color: z.string(),
})
const tournament = z.object({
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

function problemOf(failure: Failure): ApiProblem {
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

const requireModule = (ctx: ApiContext) => ctx.requireModule('tournaments')

const who = (ctx: ApiContext): Who => ({
  organizationId: ctx.principal.organizationId,
  userId: ctx.principal.userId,
  email: ctx.principal.email,
})
const isAdmin = (ctx: ApiContext) => ctx.principal.role === 'admin'
const clock = () => nowLocal()

async function memberSet(ctx: ApiContext) {
  return new Set(ctx.principal.role === 'student' ? (await ctx.ownStudents()).map((m) => m.id) : [])
}

async function viewOf(ctx: ApiContext, id: string) {
  const [event, clubs, members] = await Promise.all([
    getTournament(ctx.principal.organizationId, id),
    clubInfoMap(ctx.principal.organizationId),
    memberSet(ctx),
  ])
  if (!event) throw problems.notFound('No encontramos el torneo.', 'tournament_not_found')
  return { event, members, view: tournamentView(event, clubs.get(event.clubId), clock(), members) }
}

const sortKey = (t: { date: string; startTime: string; id: string }) => `${t.date}T${t.startTime}#${t.id}`

export const listTournamentsRoute = defineRoute({
  method: 'GET',
  path: '/tournaments',
  operationId: 'listTournaments',
  summary: 'Torneos, pozos, americanos y ligas',
  description:
    'Por defecto solo los que no han terminado, ordenados por fecha. Con `past=true` también los pasados.',
  tags: ['Torneos'],
  roles: ['admin', 'teacher', 'student'],
  query: pageQuery.extend({
    clubId: uuid.optional(),
    kind: kind.optional(),
    status: status.optional(),
    past: z.enum(['true', 'false']).optional().describe('Incluir los que ya han terminado.'),
  }),
  response: { status: 200, schema: pageOf(tournament), description: 'Una página de torneos.' },
  handler: async ({ ctx, query }) => {
    await requireModule(ctx)
    const now = clock()
    const [events, clubs, members] = await Promise.all([
      listTournaments(ctx.principal.organizationId, {
        clubId: query.clubId,
        kind: query.kind,
        status: query.status,
        endsFrom: query.past === 'true' ? undefined : now.date,
      }),
      clubInfoMap(ctx.principal.organizationId),
      memberSet(ctx),
    ])
    const items = events
      .map((e) => tournamentView(e, clubs.get(e.clubId), now, members))
      .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
    return ok(paginate(items, query, sortKey))
  },
})

export const getTournamentRoute = defineRoute({
  method: 'GET',
  path: '/tournaments/{id}',
  operationId: 'getTournament',
  summary: 'Un torneo',
  tags: ['Torneos'],
  roles: ['admin', 'teacher', 'student'],
  params: idParam,
  etag: true,
  response: { status: 200, schema: tournament, description: 'El torneo. Lleva `ETag`.' },
  handler: async ({ ctx, params }) => {
    await requireModule(ctx)
    return ok((await viewOf(ctx, params.id)).view)
  },
})

export const createTournamentRoute = defineRoute({
  method: 'POST',
  path: '/tournaments',
  operationId: 'createTournament',
  summary: 'Crea un torneo',
  description:
    'Solo administradores. Las ligas llevan `endDate`; el resto de eventos no. `deadlineDate` y `deadlineTime` son el fin del plazo de inscripción (propuesta: el día anterior a las 20:00).',
  tags: ['Torneos'],
  roles: ['admin'],
  body: tournamentSchema,
  response: { status: 201, schema: tournament, description: 'El torneo creado. `Location` apunta a él.' },
  handler: async ({ ctx, body }) => {
    await requireModule(ctx)
    const result = await createTournament(who(ctx), body)
    if (!result.ok) throw problemOf(result)
    return created((await viewOf(ctx, result.data.id)).view, `/api/v1/tournaments/${result.data.id}`)
  },
})

const patchBody = tournamentPatchSchema.extend({
  status: status
    .optional()
    .describe('`cancelled` cancela el torneo (se conservan los inscritos); `open` lo reabre.'),
  cancelReason: z.string().trim().max(200).optional(),
})

export const patchTournamentRoute = defineRoute({
  method: 'PATCH',
  path: '/tournaments/{id}',
  operationId: 'updateTournament',
  summary: 'Modifica, cancela o reabre un torneo',
  description:
    'Solo administradores. El resultado se valida igual que al crear. Si se sube el máximo, la lista de espera avanza sola. Acepta `If-Match` con el `ETag` leído.',
  tags: ['Torneos'],
  roles: ['admin'],
  params: idParam,
  body: patchBody,
  response: { status: 200, schema: tournament, description: 'El torneo actualizado.' },
  current: async ({ ctx, params }) => (await viewOf(ctx, params.id)).view,
  handler: async ({ ctx, params, body }) => {
    await requireModule(ctx)
    const current = await getTournament(ctx.principal.organizationId, params.id)
    if (!current) throw problems.notFound('No encontramos el torneo.', 'tournament_not_found')
    const { status: nextStatus, cancelReason, ...fields } = body
    if (Object.keys(fields).length > 0) {
      const merged = validateMerged(inputOf(current), fields)
      if (!merged.success) {
        throw problems.validation(
          merged.error.issues.map((i): FieldError => ({
            path: `body.${i.path.join('.')}`,
            message: i.message,
          })),
        )
      }
      const saved = await updateTournament(who(ctx), params.id, merged.data)
      if (!saved.ok) throw problemOf(saved)
    }
    if (nextStatus && nextStatus !== current.status) {
      const changed = await setTournamentStatus(who(ctx), params.id, nextStatus, cancelReason)
      if (!changed.ok) throw problemOf(changed)
    }
    return ok((await viewOf(ctx, params.id)).view)
  },
})

export const deleteTournamentRoute = defineRoute({
  method: 'DELETE',
  path: '/tournaments/{id}',
  operationId: 'deleteTournament',
  summary: 'Elimina un torneo sin inscritos',
  description:
    'Solo administradores. Con inscritos responde `409 has_entries`: se cancela en lugar de eliminarse.',
  tags: ['Torneos'],
  roles: ['admin'],
  params: idParam,
  response: { status: 204, description: 'Eliminado.' },
  handler: async ({ ctx, params }) => {
    await requireModule(ctx)
    const result = await deleteTournament(who(ctx), params.id)
    if (!result.ok) throw problemOf(result)
    return noContent()
  },
})

const entry = z.object({
  id: uuid,
  status: z.enum(['confirmed', 'waitlist']),
  waitlistPosition: z.number().int().nullable(),
  seeking: z.boolean().describe('En parejas, una persona que busca compañero.'),
  players: z.array(
    z.object({
      id: uuid.optional(),
      firstName: z.string().optional(),
      name: z.string().optional(),
      studentId: uuid.nullable().optional(),
      phone: z.string().optional(),
      guest: z.boolean().optional(),
      mine: z.boolean().optional(),
    }),
  ),
})

export const listEntriesRoute = defineRoute({
  method: 'GET',
  path: '/tournaments/{id}/entries',
  operationId: 'listTournamentEntries',
  summary: 'Participantes',
  description:
    'Confirmados primero y después la lista de espera, por orden de inscripción. Alumnos y profesores ven solo los **nombres de pila** (y el `id` de sus propios jugadores); los administradores ven nombre completo, teléfono y quién es de fuera.',
  tags: ['Torneos'],
  roles: ['admin', 'teacher', 'student'],
  params: idParam,
  response: {
    status: 200,
    schema: z.object({ data: z.array(entry), meta: z.object({ count: z.number().int() }) }),
    description: 'Los participantes.',
  },
  handler: async ({ ctx, params }) => {
    await requireModule(ctx)
    const { event, members } = await viewOf(ctx, params.id)
    const data = isAdmin(ctx) ? adminEntries(event) : publicEntries(event, members)
    return ok({ data, meta: { count: data.length } })
  },
})

const enrollBody = z.object({
  players: z
    .array(playerInput)
    .min(1)
    .max(2)
    .describe(
      'Una persona o, en eventos por parejas, la pareja. Los alumnos solo pueden indicar alumnos (ellos y su compañero); los administradores también personas de fuera (`guestName`, `guestPhone`).',
    ),
})

export const createEntryRoute = defineRoute({
  method: 'POST',
  path: '/tournaments/{id}/entries',
  operationId: 'enrollInTournament',
  summary: 'Apunta a una persona o a una pareja',
  description:
    'Si no quedan plazas para todos los de la inscripción, entra en la lista de espera (`status: waitlist`). En parejas, con un solo jugador la inscripción queda "buscando pareja". Los alumnos solo pueden apuntarse antes del fin del plazo (`registrationOpen`); los administradores, siempre que el torneo no esté cancelado.',
  tags: ['Torneos'],
  roles: ['admin', 'student'],
  params: idParam,
  body: enrollBody,
  response: {
    status: 201,
    schema: entry,
    description: 'La inscripción. `Location` apunta a la lista de participantes.',
  },
  handler: async ({ ctx, params, body }) => {
    await requireModule(ctx)
    const event = await getTournament(ctx.principal.organizationId, params.id)
    if (!event) throw problems.notFound('No encontramos el torneo.', 'tournament_not_found')
    if (body.players.length === 2 && event.format !== 'pairs') {
      throw problems.validation([
        { path: 'body.players', message: 'Este torneo es individual: apunta a una sola persona.' },
      ])
    }
    if (!isAdmin(ctx)) {
      const members = new Set((await ctx.ownStudents()).map((m) => m.id))
      const [first, second] = body.players
      if (!first.studentId || !members.has(first.studentId)) {
        throw problems.forbidden('Solo puedes apuntar a miembros de tu cuenta.')
      }
      if (second && (!second.studentId || second.studentId === first.studentId)) {
        throw problems.validation([
          { path: 'body.players.1', message: 'Tu compañero debe ser otro alumno de la academia.' },
        ])
      }
      if (!registrationOpen(event, clock())) {
        throw problems.conflict(
          'registration_closed',
          'El plazo de inscripción ha terminado. Habla con la academia.',
        )
      }
    }
    const result = await enroll(who(ctx), params.id, body.players)
    if (!result.ok) throw problemOf(result)
    const fresh = await getTournament(ctx.principal.organizationId, params.id)
    const members = await memberSet(ctx)
    if (!fresh) throw problems.notFound('No encontramos el torneo.', 'tournament_not_found')
    const list = isAdmin(ctx) ? adminEntries(fresh) : publicEntries(fresh, members)
    return created(
      list.find((e) => e.id === result.data.entryId),
      `/api/v1/tournaments/${params.id}/entries`,
    )
  },
})

const entryParams = z.object({ id: uuid, entryId: uuid })

export const deleteEntryRoute = defineRoute({
  method: 'DELETE',
  path: '/tournaments/{id}/entries/{entryId}',
  operationId: 'removeTournamentEntry',
  summary: 'Quita una inscripción entera',
  description: 'Solo administradores. Después la lista de espera avanza sola.',
  tags: ['Torneos'],
  roles: ['admin'],
  params: entryParams,
  response: { status: 204, description: 'Quitada.' },
  handler: async ({ ctx, params }) => {
    await requireModule(ctx)
    const result = await removeEntry(who(ctx), params.id, params.entryId)
    if (!result.ok) throw problemOf(result)
    return noContent()
  },
})

export const patchEntryRoute = defineRoute({
  method: 'PATCH',
  path: '/tournaments/{id}/entries/{entryId}',
  operationId: 'updateTournamentEntry',
  summary: 'Empareja o cambia de lista una inscripción',
  description:
    'Solo administradores. `pairWith` junta con otra inscripción de alguien que busca pareja (las dos deben estar sin pareja y en la misma lista). `status` mueve entre confirmados y lista de espera a mano, también por encima del máximo.',
  tags: ['Torneos'],
  roles: ['admin'],
  params: entryParams,
  body: z
    .object({
      status: z.enum(['confirmed', 'waitlist']).optional(),
      pairWith: uuid.optional().describe('Id de la otra inscripción.'),
    })
    .refine((b) => Boolean(b.status) !== Boolean(b.pairWith), 'Indica `status` o `pairWith`, no los dos'),
  response: { status: 200, schema: entry, description: 'La inscripción resultante.' },
  handler: async ({ ctx, params, body }) => {
    await requireModule(ctx)
    let entryId = params.entryId
    if (body.pairWith) {
      const paired = await pairEntries(who(ctx), params.id, params.entryId, body.pairWith)
      if (!paired.ok) throw problemOf(paired)
      entryId = paired.data.entryId
    } else {
      if (!body.status)
        throw problems.validation([{ path: 'body', message: 'Indica `status` o `pairWith`.' }])
      const changed = await setEntryStatus(who(ctx), params.id, params.entryId, body.status)
      if (!changed.ok) throw problemOf(changed)
    }
    const fresh = await getTournament(ctx.principal.organizationId, params.id)
    if (!fresh) throw problems.notFound('No encontramos el torneo.', 'tournament_not_found')
    return ok(adminEntries(fresh).find((e) => e.id === entryId))
  },
})

export const deletePlayerRoute = defineRoute({
  method: 'DELETE',
  path: '/tournaments/{id}/players/{playerId}',
  operationId: 'removeTournamentPlayer',
  summary: 'Borra a una persona del torneo',
  description:
    'Un alumno solo puede borrarse a sí mismo (o a un miembro de su cuenta) antes del fin del plazo; un administrador, a cualquiera. En una pareja, el compañero se queda buscando pareja. Después la lista de espera avanza sola.',
  tags: ['Torneos'],
  roles: ['admin', 'student'],
  params: z.object({ id: uuid, playerId: uuid }),
  response: { status: 204, description: 'Borrado.' },
  handler: async ({ ctx, params }) => {
    await requireModule(ctx)
    const event = await getTournament(ctx.principal.organizationId, params.id)
    const player = event?.entries.flatMap((e) => e.players).find((p) => p.id === params.playerId)
    if (!event || !player) throw problems.notFound('No encontramos la inscripción.', 'player_not_found')
    if (!isAdmin(ctx)) {
      const members = new Set((await ctx.ownStudents()).map((m) => m.id))
      if (!player.studentId || !members.has(player.studentId)) {
        throw problems.notFound('No encontramos la inscripción.', 'player_not_found')
      }
      if (!registrationOpen(event, clock())) {
        throw problems.conflict(
          'registration_closed',
          'El plazo ha terminado. Habla con la academia para borrarte.',
        )
      }
    }
    const result = await removePlayer(who(ctx), params.id, params.playerId)
    if (!result.ok) throw problemOf(result)
    return noContent()
  },
})

export const searchStudentsRoute = defineRoute({
  method: 'GET',
  path: '/students/search',
  operationId: 'searchStudents',
  summary: 'Busca alumnos para elegir compañero',
  description:
    'Por nombre o apellido, mínimo 2 letras. Devuelve el nombre y la inicial del apellido, no más. Con `tournamentId` se excluyen los que ya están apuntados; nunca aparecen los miembros de tu propia cuenta.',
  tags: ['Torneos'],
  roles: ['admin', 'student'],
  query: z.object({ q: z.string().trim().min(2).max(40), tournamentId: uuid.optional() }),
  response: {
    status: 200,
    schema: z.object({ data: z.array(z.object({ id: uuid, name: z.string() })) }),
    description: 'Hasta 10 alumnos.',
  },
  handler: async ({ ctx, query }) => {
    await requireModule(ctx)
    const exclude = new Set(await memberSet(ctx))
    if (query.tournamentId) {
      const event = await getTournament(ctx.principal.organizationId, query.tournamentId)
      for (const p of event?.entries.flatMap((e) => e.players) ?? [])
        if (p.studentId) exclude.add(p.studentId)
    }
    return ok({ data: await searchStudents(ctx.principal.organizationId, query.q, [...exclude]) })
  },
})
