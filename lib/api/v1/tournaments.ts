import { z } from 'zod'
import { defineRoute, created, noContent, ok } from '@/lib/api/define'
import { paginate, pageQuery } from '@/lib/api/pagination'
import { problems, type FieldError } from '@/lib/api/problem'
import { idParam, pageOf, uuid } from '@/lib/api/v1/schemas'
import { tournamentPatchSchema, tournamentSchema, validateMerged } from '@/lib/tournaments/schema'
import {
  clubInfoMap,
  createTournament,
  deleteTournament,
  getTournament,
  inputOf,
  listTournaments,
  setTournamentStatus,
  updateTournament,
} from '@/lib/tournaments/service'
import { tournamentView } from '@/lib/tournaments/views'
import {
  kind,
  status,
  tournament,
  problemOf,
  requireModule,
  who,
  clock,
  memberSet,
  viewOf,
  sortKey,
} from '@/lib/api/v1/tournaments-shared'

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
