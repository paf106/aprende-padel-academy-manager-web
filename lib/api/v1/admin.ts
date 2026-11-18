import { z } from 'zod'
import {
  courseConflicts,
  courseDeletionBlockers,
  courseSchema,
  generateCourseSlots,
} from '@/lib/classes/course-schema'
import { clubSchema } from '@/lib/classes/club-schema'
import { expandClosedDays } from '@/lib/classes/closures'
import {
  clubDeletionBlockers,
  groupDeletionBlockers,
  studentDeletionBlockers,
  teacherDeletionBlockers,
} from '@/lib/classes/deletion'
import { groupConflicts, groupSchema } from '@/lib/classes/group-schema'
import { studentSchema } from '@/lib/classes/student-schema'
import { teacherSchema } from '@/lib/classes/teacher-schema'
import { created, defineRoute, noContent, ok, type DefinedRoute } from '@/lib/api/define'
import { paginate, pageQuery } from '@/lib/api/pagination'
import { ApiProblem, problems, type FieldError } from '@/lib/api/problem'
import { pageOf, uuid } from '@/lib/api/v1/schemas'
import { mutations, studentUsage, teacherUsage } from '@/lib/data/mutations'
import {
  fullName,
  teacherName,
  type AppData,
  type Club,
  type Course,
  type Group,
  type Student,
  type Teacher,
} from '@/lib/data/types'

type Entity = { id: string; active?: boolean }

type CrudConfig<T extends Entity> = {
  /** Path segment and OpenAPI tag. */
  resource: string
  tag: string
  /** Name in singular, for the summaries ("el alumno"). */
  noun: string
  schema: z.ZodType<Record<string, unknown>>
  list: (data: AppData) => T[]
  label: (item: T) => string
  /** Extra filters of the list, besides `q` and `active`. */
  filters?: Record<string, (item: T, value: string) => boolean>
  /** Checks that ids in the body point to rows of the organization. */
  references: (data: AppData, input: Record<string, unknown>) => FieldError[]
  /** Rules that need other data, such as a teacher teaching two classes at once. */
  conflicts?: (data: AppData, input: Record<string, unknown>, id?: string) => FieldError[]
  create: (data: AppData, input: never) => AppData
  update: (data: AppData, id: string, input: never, extras: Record<string, unknown>) => AppData
  setActive: (data: AppData, id: string, active: boolean) => AppData
  remove: (data: AppData, id: string) => AppData
  blockers: (data: AppData, id: string) => string[]
  /** Properties of the resource that PATCH also accepts besides those of the schema. */
  extraPatch?: z.ZodRawShape
  /** Roles that may read (list and detail). The others in the list only see what `publicView` returns, of active items. */
  publicView?: (item: T) => unknown
}

const missing = (path: string, what: string): FieldError => ({ path, message: `${what} no existe.` })
const unknownIds = (known: readonly { id: string }[], ids: readonly string[], path: string, what: string) =>
  ids.filter((id) => !known.some((k) => k.id === id)).map(() => missing(path, what))

/** The input of an entity as the schema expects it: the schema drops what it does not know (id, active...). */
const asInput = (item: Entity) => ({ ...item }) as Record<string, unknown>

function crud<T extends Entity>(config: CrudConfig<T>): DefinedRoute[] {
  const base = `/${config.resource}`
  const itemSchema = z.object({ id: uuid }).loose().describe(`Datos de ${config.noun}.`)

  const validateInput = (data: AppData, value: unknown, id?: string) => {
    const parsed = config.schema.safeParse(value)
    if (!parsed.success) {
      throw problems.validation(
        parsed.error.issues.map((i) => ({ path: `body.${i.path.join('.')}`, message: i.message })),
      )
    }
    const errors = [
      ...config.references(data, parsed.data),
      ...(config.conflicts?.(data, parsed.data, id) ?? []),
    ]
    if (errors.length)
      throw problems.validation(
        errors.map((e) => ({ ...e, path: e.path.startsWith('body') ? e.path : `body.${e.path}` })),
      )
    return parsed.data
  }
  const find = (data: AppData, id: string) => {
    const found = config.list(data).find((item) => item.id === id)
    if (!found) throw problems.notFound(`No encontramos ${config.noun}.`, `${config.resource}_not_found`)
    return found
  }
  const sortKey = (item: T) => `${config.label(item).toLowerCase()}#${item.id}`

  const list = defineRoute({
    method: 'GET',
    path: base,
    operationId: `list${config.tag}`,
    summary: `Lista de ${config.tag.toLowerCase()}`,
    description: 'Ordenada por nombre. `q` busca en el nombre; `active` filtra por estado.',
    tags: [config.tag],
    roles: config.publicView ? ['admin', 'teacher', 'student'] : ['admin'],
    query: pageQuery.extend({
      q: z.string().trim().max(100).optional(),
      active: z.enum(['true', 'false']).optional(),
      ...Object.fromEntries(
        Object.keys(config.filters ?? {}).map((key) => [key, z.string().max(100).optional()]),
      ),
    }),
    response: { status: 200, schema: pageOf(itemSchema), description: 'Una página.' },
    handler: async ({ ctx, query }) => {
      const params = query as unknown as Record<string, string | undefined>
      const isAdmin = ctx.principal.role === 'admin'
      const items = config
        .list(await ctx.data())
        .filter((item) => {
          if (!isAdmin && !item.active) return false
          if (params.q && !config.label(item).toLowerCase().includes(params.q.toLowerCase())) return false
          if (params.active && Boolean(item.active) !== (params.active === 'true')) return false
          return Object.entries(config.filters ?? {}).every(
            ([key, test]) => !params[key] || test(item, params[key]),
          )
        })
        .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
      const page = paginate(items, query as { limit: number; cursor?: string }, sortKey)
      return ok(isAdmin || !config.publicView ? page : { ...page, data: page.data.map(config.publicView) })
    },
  })

  const get = defineRoute({
    method: 'GET',
    path: `${base}/{id}`,
    operationId: `get${config.tag}`,
    summary: `Detalle de ${config.noun}`,
    tags: [config.tag],
    roles: config.publicView ? ['admin', 'teacher', 'student'] : ['admin'],
    params: z.object({ id: uuid }),
    etag: true,
    response: { status: 200, schema: itemSchema, description: 'El recurso. Lleva `ETag`.' },
    handler: async ({ ctx, params }) => {
      const found = find(await ctx.data(), params.id)
      if (ctx.principal.role === 'admin') return ok(found)
      if (!found.active || !config.publicView)
        throw problems.notFound(`No encontramos ${config.noun}.`, `${config.resource}_not_found`)
      return ok(config.publicView(found))
    },
  })

  const create = defineRoute({
    method: 'POST',
    path: base,
    operationId: `create${config.tag}`,
    summary: `Crea ${config.noun}`,
    tags: [config.tag],
    roles: ['admin'],
    body: z
      .record(z.string(), z.unknown())
      .describe('Campos del recurso; los errores se devuelven campo a campo (422).'),
    response: { status: 201, schema: itemSchema, description: 'El recurso creado. `Location` apunta a él.' },
    handler: async ({ ctx, body }) => {
      const before = await ctx.data()
      const input = validateInput(before, body)
      const after = config.create(before, input as never)
      const known = new Set(config.list(before).map((item) => item.id))
      const added = config.list(after).find((item) => !known.has(item.id))
      if (!added) throw problems.internal()
      await ctx.save(before, after)
      return created(added, `/api/v1${base}/${added.id}`)
    },
  })

  const patch = defineRoute({
    method: 'PATCH',
    path: `${base}/{id}`,
    operationId: `update${config.tag}`,
    summary: `Modifica ${config.noun}`,
    description:
      'Envía solo los campos que cambian; el resultado completo se valida igual que al crear. `active: false` lo da de baja sin perder su historial. Acepta `If-Match` con el `ETag` leído.',
    tags: [config.tag],
    roles: ['admin'],
    params: z.object({ id: uuid }),
    body: z.object({ active: z.boolean().optional(), ...config.extraPatch }).loose(),
    response: { status: 200, schema: itemSchema, description: 'El recurso actualizado.' },
    current: async ({ ctx, params }) => find(await ctx.data(), params.id),
    handler: async ({ ctx, params, body }) => {
      const before = await ctx.data()
      const current = find(before, params.id)
      const { active, ...rest } = body as Record<string, unknown> & { active?: boolean }
      const extras: Record<string, unknown> = {}
      for (const key of Object.keys(config.extraPatch ?? {})) {
        extras[key] = rest[key]
        delete rest[key]
      }
      let after = before
      if (Object.keys(rest).length > 0) {
        const input = validateInput(before, { ...asInput(current), ...rest }, params.id)
        after = config.update(after, params.id, input as never, extras)
      }
      if (active !== undefined && active !== Boolean(current.active))
        after = config.setActive(after, params.id, active)
      await ctx.save(before, after)
      return ok(find(after, params.id))
    },
  })

  const remove = defineRoute({
    method: 'DELETE',
    path: `${base}/{id}`,
    operationId: `delete${config.tag}`,
    summary: `Elimina ${config.noun}`,
    description:
      'Solo si no tiene historial. Si lo tiene responde 409 `has_history` con los motivos en `blockers`; en ese caso se puede dar de baja con `PATCH {"active": false}`.',
    tags: [config.tag],
    roles: ['admin'],
    params: z.object({ id: uuid }),
    response: { status: 204, description: 'Eliminado.' },
    handler: async ({ ctx, params }) => {
      const before = await ctx.data()
      find(before, params.id)
      const blockers = config.blockers(before, params.id)
      if (blockers.length > 0) {
        throw new ApiProblem(
          409,
          'has_history',
          'Tiene historial: no se puede eliminar, pero se puede dar de baja.',
          { blockers },
        )
      }
      await ctx.save(before, config.remove(before, params.id))
      return noContent()
    },
  })
  return [list, get, create, patch, remove]
}

const includes = (value: string, text: string) => value.toLowerCase() === text.toLowerCase()

export const adminRoutes: DefinedRoute[] = [
  ...crud<Student>({
    resource: 'students',
    tag: 'Alumnos',
    noun: 'el alumno',
    schema: studentSchema,
    list: (d) => d.students,
    label: fullName,
    filters: {
      clubId: (s, v) => s.clubId === v,
      category: (s, v) => includes(s.category, v),
      level: (s, v) => includes(s.level, v),
      accountId: (s, v) => s.accountId === v,
    },
    references: (d, i) => [
      ...(d.clubs.some((c) => c.id === i.clubId) ? [] : [missing('clubId', 'La sede')]),
      ...unknownIds(d.clubs, (i.extraClubIds as string[]) ?? [], 'extraClubIds', 'La sede'),
      ...(i.accountId && !d.accounts.some((a) => a.id === i.accountId)
        ? [missing('accountId', 'La cuenta')]
        : []),
    ],
    create: (d, i) => mutations.createStudent(d, i),
    update: (d, id, i) => mutations.updateStudent(d, id, i),
    setActive: mutations.setStudentActive,
    remove: mutations.deleteStudent,
    blockers: (d, id) => studentDeletionBlockers(studentUsage(d.groups, id)),
  }),
  ...crud<Teacher>({
    resource: 'teachers',
    tag: 'Profesores',
    noun: 'el profesor',
    schema: teacherSchema,
    list: (d) => d.teachers,
    label: teacherName,
    filters: { clubId: (t, v) => t.clubIds.includes(v) },
    references: (d, i) => unknownIds(d.clubs, (i.clubIds as string[]) ?? [], 'clubIds', 'La sede'),
    create: (d, i) => mutations.createTeacher(d, i),
    update: (d, id, i) => mutations.updateTeacher(d, id, i),
    setActive: mutations.setTeacherActive,
    remove: mutations.deleteTeacher,
    blockers: (d, id) => teacherDeletionBlockers(teacherUsage(d.groups, id)),
  }),
  ...crud<Club>({
    resource: 'clubs',
    tag: 'Sedes',
    noun: 'la sede',
    schema: clubSchema,
    list: (d) => d.clubs,
    label: (c) => c.name,
    publicView: (c) => ({
      id: c.id,
      name: c.name,
      address: c.address,
      city: c.city,
      postalCode: c.postalCode,
      color: c.color,
      courts: c.courts,
      photo: c.photo,
      phone: c.phone,
      website: c.website,
      mapsUrl: c.mapsUrl,
      amenities: c.amenities,
      openingHours: c.openingHours,
    }),
    references: () => [],
    create: (d, i) => mutations.createClub(d, i),
    update: (d, id, i) => mutations.updateClub(d, id, i),
    setActive: mutations.setClubActive,
    remove: mutations.deleteClub,
    blockers: (d, id) =>
      clubDeletionBlockers({
        groups: d.groups.filter((g) => g.clubId === id).length,
        students: d.students.filter((s) => s.clubId === id).length,
        teachers: d.teachers.filter((t) => t.clubIds.includes(id)).length,
      }),
  }),
  ...crud<Group>({
    resource: 'groups',
    tag: 'Grupos',
    noun: 'el grupo',
    schema: groupSchema,
    list: (d) => d.groups,
    label: (g) => g.name,
    filters: { clubId: (g, v) => g.clubId === v, teacherId: (g, v) => g.teacherId === v },
    references: (d, i) => [
      ...(d.clubs.some((c) => c.id === i.clubId) ? [] : [missing('clubId', 'La sede')]),
      ...(d.teachers.some((t) => t.id === i.teacherId) ? [] : [missing('teacherId', 'El profesor')]),
      ...unknownIds(d.students, (i.studentIds as string[]) ?? [], 'studentIds', 'El alumno'),
    ],
    conflicts: (d, i, id) => {
      const input = i as z.infer<typeof groupSchema>
      return Object.entries(
        groupConflicts({
          groupId: id,
          teacherId: input.teacherId,
          weekday: input.weekday,
          start: input.start,
          duration: input.duration,
          category: input.category,
          students: d.students.filter((s) => input.studentIds.includes(s.id)),
          others: d.groups,
        }),
      ).map(([path, message]) => ({ path, message }))
    },
    create: (d, i) => mutations.createGroup(d, i),
    update: (d, id, i, extras) => {
      const from = extras.regenerateClassesFrom as string | undefined
      return mutations.updateGroup(d, id, i, { regenerate: Boolean(from), from })
    },
    extraPatch: {
      regenerateClassesFrom: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional()
        .describe('Si se indica, las clases pendientes desde esa fecha se actualizan al nuevo horario.'),
    },
    setActive: mutations.setGroupActive,
    remove: mutations.deleteGroup,
    blockers: (d, id) =>
      groupDeletionBlockers({
        completedSessions: d.sessions.filter((s) => s.groupId === id && s.status === 'completed').length,
      }),
  }),
  ...crud<Course>({
    resource: 'courses',
    tag: 'Cursos',
    noun: 'el curso',
    schema: courseSchema,
    list: (d) => d.courses,
    label: (c) => c.name,
    filters: { clubId: (c, v) => c.clubId === v, teacherId: (c, v) => c.teacherId === v },
    references: (d, i) => [
      ...(d.clubs.some((c) => c.id === i.clubId) ? [] : [missing('clubId', 'La sede')]),
      ...(d.teachers.some((t) => t.id === i.teacherId) ? [] : [missing('teacherId', 'El profesor')]),
      ...unknownIds(d.students, (i.studentIds as string[]) ?? [], 'studentIds', 'El alumno'),
    ],
    conflicts: (d, i, id) => {
      const input = i as z.infer<typeof courseSchema>
      const slots = generateCourseSlots(input, expandClosedDays(d.closures, input.clubId))
      if (slots.length === 0)
        return [{ path: 'weekdays', message: 'Ningún día del curso cae en las fechas elegidas' }]
      return Object.entries(
        courseConflicts({
          teacherId: input.teacherId,
          category: input.category,
          slots,
          students: d.students.filter((s) => input.studentIds.includes(s.id)),
          existing: d.sessions.filter((s) => s.courseId !== id),
        }),
      ).map(([path, message]) => ({ path, message }))
    },
    create: (d, i) => mutations.createCourse(d, i),
    update: (d, id, i) => mutations.updateCourse(d, id, i),
    setActive: mutations.setCourseActive,
    remove: mutations.deleteCourse,
    blockers: (d, id) =>
      courseDeletionBlockers({
        completedSessions: d.sessions.filter((s) => s.courseId === id && s.status === 'completed').length,
      }),
  }),
]
