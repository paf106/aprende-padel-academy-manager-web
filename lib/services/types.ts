import type { AttendanceStatus, PaymentMethod } from '@/lib/core/types'

export type ApiRole = 'admin' | 'teacher' | 'student'

/** Who is calling the API, read from the verified JWT. The ids come from app_metadata, which users cannot edit. */
export type Principal =
  | { role: 'admin'; userId: string; email: string; organizationId: string }
  | { role: 'teacher'; userId: string; email: string; organizationId: string; teacherId: string }
  | {
      role: 'student'
      userId: string
      email: string
      organizationId: string
      /** The billing account of the student: payments are the account's. */
      accountId: string
      /** The student of this login: classes, tournaments and statistics are theirs alone. */
      studentId: string
    }

export type Attendance = AttendanceStatus
export type ClassStatus = 'pending' | 'completed' | 'cancelled'

export type ClassCard = {
  id: string
  date: string
  start: string
  duration: number
  status: ClassStatus
  cancelReason: string | null
  kind: 'group' | 'private'
  title: string
  level: string | null
  club: { name: string; address: string; city: string; photo: string; color: string }
  clubId: string
  teacher: string
  teacherId: string
}

/** What a student (or tutor) sees: their own members and the first names of the classmates. */
export type StudentClass = ClassCard & {
  mine: { studentId: string; name: string; attendance: Attendance }[]
  classmates: string[]
}

export type TeacherClass = ClassCard & {
  students: { id: string; name: string; phone: string; attendance: Attendance; guest: boolean }[]
}

export type StudentPayments = {
  month: string
  accountName: string
  status: 'paid' | 'partial' | 'pending' | 'none'
  dueCents: number
  paidCents: number
  balanceCents: number
  debtCents: number
  members: {
    memberId: string
    name: string
    classesPerWeek: number
    billedClasses: number
    classDates: string[]
    shareCents: number
    extraCents: number
    discountCents: number
    totalCents: number
  }[]
  extraCharges: { id: string; description: string; amountCents: number }[]
  payments: {
    id: string
    paidOn: string
    method: PaymentMethod
    amountCents: number
    voided: boolean
    voidReason: string | null
  }[]
}

export type TeacherPayments = {
  month: string
  paymentsEnabled: boolean
  allowedMethods: PaymentMethod[]
  settlement: {
    amountCents: number
    sessions: number
    hours: number
    paid: { paidOn: string; amountCents: number } | null
  }
  accounts: {
    accountId: string
    name: string
    status: 'paid' | 'partial' | 'pending' | 'none'
    dueCents: number
    paidCents: number
    balanceCents: number
  }[]
  /** The same accounts by group: the students of each active group of the teacher, and the rest in `others`. */
  groups: {
    id: string
    name: string
    clubName: string
    weekday: number
    start: string
    students: { studentId: string; name: string; accountId: string; accountName: string }[]
  }[]
  others: { studentId: string; name: string; accountId: string; accountName: string }[]
}

export type Profile =
  | { role: 'admin'; email: string }
  | {
      role: 'student'
      email: string
      phone: string
      studentId: string
      name: string
      accountId: string
      /** The billing account, which can be shared with a family. */
      accountName: string
      /** Only the student of the login; kept as a list for older apps. */
      members: { id: string; name: string; category: 'adult' | 'child' }[]
    }
  | { role: 'teacher'; email: string; name: string; phone: string; clubs: string[] }

export type ActionResult<T> =
  { ok: true; data: T } | { ok: false; status: number; error: string; code?: string }
