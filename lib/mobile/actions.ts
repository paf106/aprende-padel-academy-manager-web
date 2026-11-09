import { cancellationReasons, type PaymentMethod } from '@/lib/core/types'
import { mutations } from '@/lib/data/mutations'
import type { AppData } from '@/lib/data/types'
import type { ActionResult, Attendance, Principal } from '@/lib/mobile/types'
import { teacherAccountIds } from '@/lib/mobile/views'

type TeacherPrincipal = Extract<Principal, { role: 'teacher' }>
type StudentPrincipal = Extract<Principal, { role: 'student' }>

const fail = (status: number, error: string): ActionResult<never> => ({ ok: false, status, error })
const ok = (data: AppData): ActionResult<AppData> => ({ ok: true, data })

const PHONE = /^\+?[0-9][0-9 ]{5,18}$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/** A teacher only works on classes they give (substitutions included). */
function ownSession(data: AppData, principal: TeacherPrincipal, sessionId: string) {
  const session = data.sessions.find((s) => s.id === sessionId)
  if (!session) return { error: fail(404, 'No encontramos la clase.') }
  if (session.teacherId !== principal.teacherId)
    return { error: fail(403, 'Esta clase la imparte otro profesor.') }
  return { session }
}

/** Marks one student, or everybody, as present or absent. */
export function setAttendance(
  data: AppData,
  principal: TeacherPrincipal,
  input: { sessionId: string; studentId?: string; attendance: Attendance },
): ActionResult<AppData> {
  const found = ownSession(data, principal, input.sessionId)
  if (found.error) return found.error
  const { session } = found
  if (session.status === 'cancelled') return fail(409, 'La clase está cancelada.')
  if (input.studentId && !session.studentIds.includes(input.studentId)) {
    return fail(404, 'El alumno no está en esta clase.')
  }
  const targets = input.studentId ? [input.studentId] : session.studentIds
  const attendance = {
    ...session.attendance,
    ...Object.fromEntries(targets.map((id) => [id, input.attendance])),
  }
  return ok(mutations.updateSession(data, session.id, { attendance }))
}

export type StatusInput =
  | { status: 'completed' }
  | { status: 'pending' }
  | { status: 'cancelled'; reason: string; creditedStudentIds?: string[] }

/** Changes the state of a class: finished, cancelled (with a reason, even days before) or back to pending. */
export function setStatus(
  data: AppData,
  principal: TeacherPrincipal,
  sessionId: string,
  input: StatusInput,
  today: string,
): ActionResult<AppData> {
  const found = ownSession(data, principal, sessionId)
  if (found.error) return found.error
  const { session } = found

  if (input.status === 'pending') {
    if (session.status === 'pending') return fail(409, 'La clase ya está pendiente.')
    return ok(mutations.resetSession(data, session.id))
  }
  if (session.status !== 'pending')
    return fail(409, 'Vuelve a poner la clase en pendiente antes de cambiar su estado.')

  if (input.status === 'completed') {
    if (session.date > today) return fail(400, 'No se puede terminar una clase que aún no ha llegado.')
    return ok(mutations.updateSession(data, session.id, { status: 'completed' }))
  }

  if (!(cancellationReasons as readonly string[]).includes(input.reason)) {
    return fail(400, 'El motivo de la cancelación no es válido.')
  }
  let credited: string[] | undefined
  if (input.reason === 'single_attendee') {
    credited = input.creditedStudentIds ?? []
    if (credited.length === 0 || !credited.every((id) => session.studentIds.includes(id))) {
      return fail(400, 'Indica el alumno que podía asistir.')
    }
  }
  return ok(mutations.cancelSessions(data, [session.id], input.reason, credited))
}

/** A teacher registers a payment of a student of theirs. It counts directly; only an admin can void it. */
export function registerPayment(
  data: AppData,
  principal: TeacherPrincipal,
  input: { accountId: string; month: string; amountCents: number; method: PaymentMethod; paidOn: string },
  today: string,
  paymentsEnabled: boolean,
): ActionResult<AppData> {
  if (!paymentsEnabled) return fail(403, 'El módulo de pagos no está activado.')
  if (!MONTH.test(input.month)) return fail(400, 'El mes no es válido.')
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0 || input.amountCents > 1_000_000) {
    return fail(400, 'El importe no es válido.')
  }
  if (!data.billing.allowedPaymentMethods.includes(input.method))
    return fail(400, 'Método de pago no permitido.')
  if (!ISO_DATE.test(input.paidOn) || input.paidOn > today)
    return fail(400, 'La fecha del pago no es válida.')
  if (!teacherAccountIds(data, principal.teacherId, input.month).has(input.accountId)) {
    return fail(403, 'Esta cuenta no es de alumnos de tus clases.')
  }
  return ok(
    mutations.addPayment(data, {
      accountId: input.accountId,
      month: input.month,
      amountCents: input.amountCents,
      method: input.method,
      paidOn: input.paidOn,
    }),
  )
}

/** The user changes their contact phone: adults keep it as their own, children's accounts as the guardian's. */
export function updateContactPhone(
  data: AppData,
  principal: StudentPrincipal,
  phone: string,
): ActionResult<AppData> {
  const cleaned = phone.trim()
  if (!PHONE.test(cleaned)) return fail(400, 'El teléfono no es válido.')
  if (!data.students.some((s) => s.accountId === principal.accountId))
    return fail(404, 'No encontramos tu cuenta.')
  return ok({
    ...data,
    students: data.students.map((s) => {
      if (s.accountId !== principal.accountId) return s
      return s.category === 'child' ? { ...s, guardianPhone: cleaned } : { ...s, phone: cleaned }
    }),
  })
}
