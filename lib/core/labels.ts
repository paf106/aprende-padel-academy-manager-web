import type {
  AttendanceStatus,
  CancellationReason,
  ClassStatus,
  ModuleId,
  PaymentMethod,
  StudentCategory,
  StudentGender,
  StudentLevel,
} from '@/lib/core/types'

export const classStatusLabels: Record<ClassStatus, string> = {
  pending: 'Pendiente',
  completed: 'Terminada',
  cancelled: 'Cancelada',
}
export const attendanceLabels: Record<AttendanceStatus, string> = {
  unmarked: 'Sin marcar',
  present: 'Asiste',
  absent: 'No asiste',
}
export const levelLabels: Record<StudentLevel, string> = {
  starter: 'Iniciación',
  beginner: 'Principiante',
  intermediate: 'Medio',
  advanced: 'Avanzado',
  competition: 'Competición',
}
export const categoryLabels: Record<StudentCategory, string> = { adult: 'Adultos', child: 'Niños' }
export const moduleLabels: Record<ModuleId, string> = {
  classes: 'Clases',
  courts: 'Pistas',
  payments: 'Pagos',
  inventory: 'Inventario',
  tournaments: 'Torneos',
}
export const paymentMethodLabels: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  bizum: 'Bizum',
}

export const genderLabels: Record<StudentGender, string> = {
  female: 'Femenino',
  male: 'Masculino',
  other: 'Otro',
  unspecified: 'Sin especificar',
}

export const cancellationReasonLabels: Record<CancellationReason, string> = {
  rain: 'Lluvia',
  bad_weather: 'Mal tiempo',
  teacher_absent: 'El profesor no asiste',
  teacher_late: 'Retraso del profesor (20 min o más)',
  single_attendee: 'Solo asiste un alumno',
  no_show: 'No vino ningún alumno',
  other: 'Otro motivo',
}

/** Individual, couple or family, depending on how many students share the billing account. */
export const accountKindLabel = (memberCount: number) =>
  memberCount <= 1 ? 'Individual' : memberCount === 2 ? 'Pareja' : 'Familia'

/** Monday to Sunday in Spanish: index 0 is Monday, so the ISO weekday (1 to 7) is the position plus one. */
export const weekdayNames = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const

/** The options of a select from a list of values and their labels. */
export const optionsOf = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
  values.map((value) => ({ value, label: labels[value] }))

/** The words for how an account stands in a month. Shared by the badge, the filters and the CSV. */
export const paymentStatusLabels = {
  paid: 'Pagado',
  partial: 'Parcial',
  pending: 'No pagado',
  none: 'Sin importe',
} as const

/** A group's weekday and start in one phrase: "Lunes 18:00". */
export const groupSchedule = (g: { weekday: number; start: string }) =>
  `${weekdayNames[g.weekday - 1]} ${g.start}`
