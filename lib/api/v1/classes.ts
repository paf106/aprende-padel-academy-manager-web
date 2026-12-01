import { z } from 'zod'
import { defineRoute, ok } from '@/lib/api/define'
import {
  pageOf as pageSchema,
  attendanceStatus,
  classPatchBody,
  classStatus,
  idParam,
  isoDate,
  resolveRange,
  studentClass,
  teacherClass,
  uuid,
} from '@/lib/api/v1/schemas'
import { paginate, pageQuery } from '@/lib/api/pagination'
import { fromAction, problems } from '@/lib/api/problem'
import type { AppData } from '@/lib/data/types'
import { setAttendance, setStatus } from '@/lib/services/actions'
import type { Principal } from '@/lib/services/types'
import { staffClassById, staffClasses, studentClassById, studentClasses } from '@/lib/services/views'

type Staff = Extract<Principal, { role: 'admin' | 'teacher' }>

const classView = z.union([teacherClass, studentClass])

/** The class as the caller may see it, or null when it does not exist for them. */
function viewOf(data: AppData, principal: Principal, id: string) {
  if (principal.role === 'student') return studentClassById(data, principal, id)
  return staffClassById(data, principal, id)
}

function staffOf(principal: Principal): Staff {
  if (principal.role === 'student') throw problems.forbidden()
  return principal
}

const sortKey = (item: { date: string; start: string; id: string }) => `${item.date}T${item.start}#${item.id}`

export const listClasses = defineRoute({
  method: 'GET',
  path: '/classes',
  operationId: 'listClasses',
  summary: 'Lista de clases',
  description:
    'Alumnos: las clases de su cuenta, con los nombres de pila de los compañeros. Profesores: las que imparten, con teléfono de los alumnos. Administradores: todas. Ordenadas por fecha y hora.',
  tags: ['Clases'],
  roles: ['admin', 'teacher', 'student'],
  query: pageQuery.extend({
    from: isoDate.optional().describe('Desde (por defecto, hace 30 días).'),
    to: isoDate.optional().describe('Hasta (por defecto, dentro de 60 días). Rango máximo: 400 días.'),
    status: classStatus.optional(),
    teacherId: uuid.optional().describe('Solo administradores.'),
    clubId: uuid.optional().describe('Solo administradores.'),
  }),
  response: { status: 200, schema: pageSchema(classView), description: 'Una página de clases.' },
  handler: async ({ ctx, query }) => {
    const range = resolveRange(query, ctx.today)
    const data = await ctx.data()
    const principal = ctx.principal
    const items =
      principal.role === 'student'
        ? studentClasses(data, principal, range).filter((c) => !query.status || c.status === query.status)
        : staffClasses(data, principal, {
            ...range,
            status: query.status,
            clubId: query.clubId,
            teacherId: principal.role === 'admin' ? query.teacherId : undefined,
          })
    return ok(
      paginate(
        items.sort((a, b) => sortKey(a).localeCompare(sortKey(b))),
        query,
        sortKey,
      ),
    )
  },
})

export const getClass = defineRoute({
  method: 'GET',
  path: '/classes/{id}',
  operationId: 'getClass',
  summary: 'Una clase',
  tags: ['Clases'],
  roles: ['admin', 'teacher', 'student'],
  params: idParam,
  etag: true,
  response: { status: 200, schema: classView, description: 'La clase. Lleva `ETag`.' },
  handler: async ({ ctx, params }) => {
    const found = viewOf(await ctx.data(), ctx.principal, params.id)
    if (!found) throw problems.notFound('No encontramos la clase.', 'class_not_found')
    return ok(found)
  },
})

export const patchClass = defineRoute({
  method: 'PATCH',
  path: '/classes/{id}',
  operationId: 'updateClass',
  summary: 'Termina, cancela o reabre una clase',
  description:
    '`completed` también vale para una clase que aún no ha llegado (las apps piden confirmación antes; cuenta para la liquidación del profesor); `cancelled` con motivo (también días antes; con `single_attendee` hay que indicar al alumno que podía asistir); `pending` la reabre. Una clase cancelada o terminada debe reabrirse antes de cambiar su estado. Acepta `If-Match` con el `ETag` de la clase.',
  tags: ['Clases'],
  roles: ['admin', 'teacher'],
  params: idParam,
  body: classPatchBody,
  response: { status: 200, schema: teacherClass, description: 'La clase actualizada.' },
  current: async ({ ctx, params }) => staffClassById(await ctx.data(), staffOf(ctx.principal), params.id),
  handler: async ({ ctx, params, body }) => {
    const principal = staffOf(ctx.principal)
    const before = await ctx.data()
    const input =
      body.status === 'cancelled'
        ? {
            status: 'cancelled' as const,
            reason: body.cancellation.reason,
            creditedStudentIds: body.cancellation.creditedStudentIds,
          }
        : body
    const result = setStatus(before, principal, params.id, input)
    if (!result.ok) throw fromAction(result)
    await ctx.save(before, result.data)
    return ok(staffClassById(result.data, principal, params.id))
  },
})

const attendanceBody = z.object({ status: attendanceStatus })

export const putAttendee = defineRoute({
  method: 'PUT',
  path: '/classes/{id}/attendance/{studentId}',
  operationId: 'setAttendance',
  summary: 'Marca la asistencia de un alumno',
  description: 'No se puede marcar en una clase cancelada. Repetir la misma petición no cambia nada.',
  tags: ['Clases'],
  roles: ['admin', 'teacher'],
  params: z.object({ id: uuid, studentId: uuid }),
  body: attendanceBody,
  response: { status: 200, schema: teacherClass, description: 'La clase con la asistencia actualizada.' },
  handler: async ({ ctx, params, body }) => {
    const principal = staffOf(ctx.principal)
    const before = await ctx.data()
    const result = setAttendance(before, principal, {
      sessionId: params.id,
      studentId: params.studentId,
      attendance: body.status,
    })
    if (!result.ok) throw fromAction(result)
    await ctx.save(before, result.data)
    return ok(staffClassById(result.data, principal, params.id))
  },
})

export const patchAttendance = defineRoute({
  method: 'PATCH',
  path: '/classes/{id}/attendance',
  operationId: 'setAttendanceBulk',
  summary: 'Marca la asistencia de varios alumnos',
  description: 'Sin `studentIds` marca a todos los alumnos de la clase.',
  tags: ['Clases'],
  roles: ['admin', 'teacher'],
  params: idParam,
  body: attendanceBody.extend({ studentIds: z.array(uuid).min(1).max(50).optional() }),
  response: { status: 200, schema: teacherClass, description: 'La clase con la asistencia actualizada.' },
  handler: async ({ ctx, params, body }) => {
    const principal = staffOf(ctx.principal)
    let current = await ctx.data()
    const before = current
    const targets: (string | undefined)[] = body.studentIds ?? [undefined]
    for (const studentId of targets) {
      const result = setAttendance(current, principal, {
        sessionId: params.id,
        studentId,
        attendance: body.status,
      })
      if (!result.ok) throw fromAction(result)
      current = result.data
    }
    await ctx.save(before, current)
    return ok(staffClassById(current, principal, params.id))
  },
})
