import { z } from 'zod'
import { defineRoute, created, noContent, ok } from '@/lib/api/define'
import { problems } from '@/lib/api/problem'
import { idParam, uuid } from '@/lib/api/v1/schemas'
import { registrationOpen } from '@/lib/tournaments/rules'
import { playerInput } from '@/lib/tournaments/schema'
import {
  enroll,
  getTournament,
  pairEntries,
  removeEntry,
  removePlayer,
  searchStudents,
  setEntryStatus,
} from '@/lib/tournaments/service'
import { adminEntries, publicEntries } from '@/lib/tournaments/views'
import {
  problemOf,
  requireModule,
  who,
  isAdmin,
  clock,
  memberSet,
  viewOf,
} from '@/lib/api/v1/tournaments-shared'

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
