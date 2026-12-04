import { cancellationReasons, type CancellationReason } from '@/lib/core/types'

export type CancellationRule = {
  /** The teacher is paid as if the class had been given. */
  teacherPaid: boolean
  /**
   * What the students are charged: 'settings' follows the organization's list of reasons that are not charged,
   * 'creditedOnly' credits just the students named in the cancellation, 'never' always charges them.
   */
  studentCredit: 'settings' | 'creditedOnly' | 'never'
  /** The organization can choose whether the reason gives a credit. */
  configurable: boolean
}

/** What each cancellation reason means for the teacher's pay and for the students' fee. The only place it is decided. */
export const cancellationPolicy: Record<CancellationReason, CancellationRule> = {
  rain: { teacherPaid: false, studentCredit: 'settings', configurable: true },
  bad_weather: { teacherPaid: false, studentCredit: 'settings', configurable: true },
  teacher_absent: { teacherPaid: false, studentCredit: 'settings', configurable: true },
  teacher_late: { teacherPaid: false, studentCredit: 'settings', configurable: true },
  other: { teacherPaid: false, studentCredit: 'settings', configurable: true },
  // Only one student could come: that student is never charged, the others are, and the teacher is not paid.
  single_attendee: { teacherPaid: false, studentCredit: 'creditedOnly', configurable: false },
  // Nobody came: the students lose the class and the teacher is paid for it.
  no_show: { teacherPaid: true, studentCredit: 'never', configurable: false },
}

/** Reasons the organization may switch on or off as "not charged to the student". */
export const configurableCreditReasons = cancellationReasons.filter(
  (reason) => cancellationPolicy[reason].configurable,
)

/** A class cancelled without a stored reason is treated as rain, as it always was. */
const DEFAULT_CANCELLATION_REASON: CancellationReason = 'rain'

/** What the cancellation means for the money, in a sentence for the person who just cancelled. */
export function cancellationSummary(reason: CancellationReason) {
  const rule = cancellationPolicy[reason]
  const teacher = rule.teacherPaid ? 'Se paga al profesor.' : 'No se paga al profesor.'
  const students =
    rule.studentCredit === 'never'
      ? 'Se cobra a los alumnos.'
      : rule.studentCredit === 'creditedOnly'
        ? 'El alumno que podía venir no paga; los demás sí.'
        : 'Los descuentos se recalculan.'
  return `${teacher} ${students}`
}

export const reasonOf = (cancelReason: string | undefined): CancellationReason =>
  (cancellationReasons as readonly string[]).includes(cancelReason ?? '')
    ? (cancelReason as CancellationReason)
    : DEFAULT_CANCELLATION_REASON

/** What the form tells before cancelling: whether the students are charged and whether the teacher is paid, for the reason chosen. */
export function cancellationExplanation(reason: CancellationReason, creditReasons: readonly string[]) {
  const rule = cancellationPolicy[reason]
  const teacher = rule.teacherPaid
    ? 'El profesor sí cobra la clase.'
    : 'La clase cancelada no se paga al profesor.'
  const students =
    rule.studentCredit === 'never'
      ? 'Los alumnos pierden la clase: se les cobra igualmente.'
      : rule.studentCredit === 'creditedOnly'
        ? 'Solo al alumno que podía venir se le descuenta la clase.'
        : creditReasons.includes(reason)
          ? 'Este motivo da descuento: la clase se resta de la mensualidad de los alumnos afectados.'
          : 'Este motivo no da descuento: la clase se cobra igualmente.'
  return `${students} ${teacher}`
}
