import { cancellationReasons, type PaymentMethod } from '@/lib/core/types'
import { mutations } from '@/lib/data/mutations'
import type { AppData } from '@/lib/data/types'
import type { ActionResult, Attendance, Principal } from '@/lib/services/types'
import { teacherAccountIds } from '@/lib/services/views'

type TeacherPrincipal = Extract<Principal, { role: 'teacher' }>
type AdminPrincipal = Extract<Principal, { role: 'admin' }>
/** Admins and teachers run classes; teachers only the ones they give. */
type Staff = TeacherPrincipal | AdminPrincipal
type StudentPrincipal = Extract<Principal, { role: 'student' }>

const fail = (status: number, error: string, code?: string): ActionResult<never> => ({
  ok: false,
  status,
  error,
  code,
})
const ok = (data: AppData): ActionResult<AppData> => ({ ok: true, data })

const PHONE = /^\+?[0-9][0-9 ]{5,18}$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/** A teacher only works on classes they give (substitutions included). Other classes look like they do not exist. */
function ownSession(data: AppData, principal: Staff, sessionId: string) {
  const session = data.sessions.find((s) => s.id === sessionId)
  if (!session || (principal.role === 'teacher' && session.teacherId !== principal.teacherId)) {
    return { error: fail(404, 'No encontramos la clase.', 'class_not_found') }
  }
  return { session }
}

/** Marks one student, or everybody, as present or absent. */
export function setAttendance(
  data: AppData,
  principal: Staff,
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
  principal: Staff,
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
  principal: Staff,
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
  if (!data.accounts.some((a) => a.id === input.accountId))
    return fail(404, 'No encontramos la cuenta.', 'account_not_found')
  if (
    principal.role === 'teacher' &&
    !teacherAccountIds(data, principal.teacherId, input.month).has(input.accountId)
  ) {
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

/** An admin voids a payment: a new entry points to it and the original stays in the history. */
export function reversePayment(data: AppData, paymentId: string, reason: string): ActionResult<AppData> {
  const payment = data.payments.find((p) => p.id === paymentId)
  if (!payment || payment.reversesId) return fail(404, 'No encontramos el pago.', 'payment_not_found')
  if (data.payments.some((p) => p.reversesId === paymentId))
    return fail(409, 'El pago ya está anulado.', 'payment_already_voided')
  if (!reason.trim()) return fail(400, 'Indica el motivo de la anulación.')
  return ok(mutations.voidPayment(data, paymentId, reason))
}

/** An admin marks the month of a teacher as paid, keeping what was paid. */
export function payTeacherSettlement(
  data: AppData,
  input: {
    teacherId: string
    month: string
    paidOn: string
    amountCents: number
    sessions: number
    hours: number
  },
  today: string,
): ActionResult<AppData> {
  if (!data.teachers.some((t) => t.id === input.teacherId))
    return fail(404, 'No encontramos al profesor.', 'teacher_not_found')
  if (!MONTH.test(input.month)) return fail(400, 'El mes no es válido.')
  if (!ISO_DATE.test(input.paidOn) || input.paidOn > today)
    return fail(400, 'La fecha del pago no es válida.')
  if (input.amountCents <= 0) return fail(409, 'No hay nada que liquidar este mes.', 'nothing_to_settle')
  if (data.teacherSettlements.some((s) => s.teacherId === input.teacherId && s.month === input.month)) {
    return fail(409, 'Este mes ya está liquidado.', 'settlement_already_paid')
  }
  const { teacherId, month, paidOn, ...paid } = input
  return ok(mutations.markSettlementPaid(data, teacherId, month, paidOn, paid))
}

export function undoTeacherSettlement(
  data: AppData,
  teacherId: string,
  month: string,
): ActionResult<AppData> {
  const record = data.teacherSettlements.find((s) => s.teacherId === teacherId && s.month === month)
  if (!record) return fail(404, 'Este mes no está liquidado.', 'settlement_not_found')
  return ok(mutations.undoSettlement(data, record.id))
}
