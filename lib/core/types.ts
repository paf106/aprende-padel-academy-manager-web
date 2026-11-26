export const roles = ['admin', 'teacher', 'student'] as const
export type AppRole = (typeof roles)[number]

export const classStatuses = ['pending', 'completed', 'cancelled'] as const
export type ClassStatus = (typeof classStatuses)[number]

export const studentLevels = ['starter', 'beginner', 'intermediate', 'advanced', 'competition'] as const
export type StudentLevel = (typeof studentLevels)[number]
export const studentCategories = ['adult', 'child'] as const
export type StudentCategory = (typeof studentCategories)[number]
export const studentGenders = ['female', 'male', 'other', 'unspecified'] as const
export type StudentGender = (typeof studentGenders)[number]
export const attendanceStatuses = ['unmarked', 'present', 'absent'] as const
export type AttendanceStatus = (typeof attendanceStatuses)[number]

export type ModuleId = 'classes' | 'courts' | 'payments' | 'inventory' | 'tournaments'
export const paymentMethods = ['cash', 'transfer', 'bizum'] as const
export type PaymentMethod = (typeof paymentMethods)[number]

/** Lengths of a class in minutes. */
export const classDurations = [60, 90] as const
export type ClassDuration = (typeof classDurations)[number]

export const cancellationReasons = [
  'rain',
  'bad_weather',
  'teacher_absent',
  'teacher_late',
  'single_attendee',
  'no_show',
  'other',
] as const
export type CancellationReason = (typeof cancellationReasons)[number]
