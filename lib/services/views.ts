import { buildCharges, buildSettlements, activePayments } from '@/lib/data/billing'
import { fullName, type AppData, type Session } from '@/lib/data/types'
import type {
  ClassCard,
  ClassStatus,
  Principal,
  Profile,
  StudentClass,
  StudentPayments,
  TeacherClass,
  TeacherPayments,
} from '@/lib/services/types'

type StudentPrincipal = Extract<Principal, { role: 'student' }>
type TeacherPrincipal = Extract<Principal, { role: 'teacher' }>
type AdminPrincipal = Extract<Principal, { role: 'admin' }>

export const membersOfAccount = (data: AppData, accountId: string) =>
  data.students.filter((s) => s.accountId === accountId)

function card(data: AppData, session: Session): ClassCard {
  const club = data.clubs.find((c) => c.id === session.clubId)
  const teacher = data.teachers.find((t) => t.id === session.teacherId)
  const group = data.groups.find((g) => g.id === session.groupId)
  const course = data.courses.find((c) => c.id === session.courseId)
  return {
    id: session.id,
    date: session.date,
    start: session.start,
    duration: session.duration,
    status: session.status,
    cancelReason: session.status === 'cancelled' ? (session.cancelReason ?? null) : null,
    kind: session.kind === 'private' ? 'private' : 'group',
    title: session.kind === 'private' ? 'Clase particular' : (course?.name ?? group?.name ?? 'Clase'),
    level: session.level ?? group?.level ?? null,
    club: {
      name: club?.name ?? '',
      address: club?.address ?? '',
      city: club?.city ?? '',
      photo: club?.photo ?? '',
      color: club?.color ?? 'brand',
    },
    clubId: session.clubId,
    teacher: teacher ? fullName(teacher) : '',
    teacherId: session.teacherId,
  }
}

const byTime = (a: { date: string; start: string }, b: { date: string; start: string }) =>
  a.date.localeCompare(b.date) || a.start.localeCompare(b.start)

export type DateRange = { from: string; to: string }

function studentClass(data: AppData, principal: StudentPrincipal, session: Session): StudentClass | null {
  const members = data.students.filter((s) => s.id === principal.studentId)
  const memberIds = new Set(members.map((m) => m.id))
  const mine = session.studentIds.filter((id) => memberIds.has(id))
  if (mine.length === 0) return null
  const classmates = session.studentIds
    .filter((id) => !memberIds.has(id))
    .map((id) => data.students.find((s) => s.id === id)?.firstName ?? '')
    .filter(Boolean)
  return {
    ...card(data, session),
    mine: mine.map((id) => {
      const member = members.find((m) => m.id === id)
      return {
        studentId: id,
        name: member ? fullName(member) : '',
        attendance: session.attendance?.[id] ?? 'unmarked',
      }
    }),
    classmates: [...new Set(classmates)].sort((a, b) => a.localeCompare(b, 'es')),
  }
}

export function studentClasses(data: AppData, principal: StudentPrincipal, range: DateRange): StudentClass[] {
  return data.sessions
    .filter((s) => s.date >= range.from && s.date <= range.to)
    .sort(byTime)
    .flatMap((s) => studentClass(data, principal, s) ?? [])
}

export function studentClassById(data: AppData, principal: StudentPrincipal, id: string) {
  const session = data.sessions.find((s) => s.id === id)
  return session ? studentClass(data, principal, session) : null
}

function teacherClass(data: AppData, session: Session): TeacherClass {
  return {
    ...card(data, session),
    students: session.studentIds
      .flatMap((id) => data.students.find((s) => s.id === id) ?? [])
      .map((student) => ({
        id: student.id,
        name: fullName(student),
        phone: student.phone || student.guardianPhone,
        attendance: session.attendance?.[student.id] ?? 'unmarked',
        guest: Boolean(session.guests?.[student.id]),
      }))
      .sort((a, b) => Number(a.guest) - Number(b.guest) || a.name.localeCompare(b.name, 'es')),
  }
}

export function teacherClasses(data: AppData, principal: TeacherPrincipal, range: DateRange): TeacherClass[] {
  return data.sessions
    .filter((s) => s.teacherId === principal.teacherId && s.date >= range.from && s.date <= range.to)
    .sort(byTime)
    .map((s) => teacherClass(data, s))
}

export type ClassFilter = DateRange & { status?: ClassStatus; teacherId?: string; clubId?: string }

/** Classes of an admin (any teacher) or of a teacher (only their own), with optional filters. */
export function staffClasses(
  data: AppData,
  principal: TeacherPrincipal | AdminPrincipal,
  filter: ClassFilter,
): TeacherClass[] {
  const own = principal.role === 'teacher' ? principal.teacherId : filter.teacherId
  return data.sessions
    .filter(
      (s) =>
        s.date >= filter.from &&
        s.date <= filter.to &&
        (!own || s.teacherId === own) &&
        (!filter.clubId || s.clubId === filter.clubId) &&
        (!filter.status || s.status === filter.status),
    )
    .sort(byTime)
    .map((s) => teacherClass(data, s))
}

export function staffClassById(data: AppData, principal: TeacherPrincipal | AdminPrincipal, id: string) {
  const session = data.sessions.find(
    (s) => s.id === id && (principal.role === 'admin' || s.teacherId === principal.teacherId),
  )
  return session ? teacherClass(data, session) : null
}

export function teacherClassById(data: AppData, principal: TeacherPrincipal, id: string) {
  const session = data.sessions.find((s) => s.id === id && s.teacherId === principal.teacherId)
  return session ? teacherClass(data, session) : null
}

export function studentPayments(data: AppData, principal: StudentPrincipal, month: string): StudentPayments {
  const account = data.accounts.find((a) => a.id === principal.accountId)
  const charge = buildCharges(data, `${month}-01`).find((c) => c.account.id === principal.accountId)
  const active = new Set(activePayments(data.payments).map((p) => p.id))
  const payments = data.payments.filter(
    (p) => p.accountId === principal.accountId && p.month === month && !p.reversesId,
  )
  return {
    month,
    accountName: account?.name ?? '',
    status: charge?.status ?? 'none',
    dueCents: charge?.dueCents ?? 0,
    paidCents: charge?.paidCents ?? 0,
    balanceCents: charge?.balanceCents ?? 0,
    debtCents: charge?.debtCents ?? 0,
    members: (charge?.members ?? []).map((line) => ({
      memberId: line.memberId,
      name: line.name,
      classesPerWeek: line.classesPerWeek,
      billedClasses: line.billedClasses,
      classDates: line.classDates,
      shareCents: line.shareCents,
      extraCents: line.extraCents,
      discountCents: line.discountCents,
      totalCents: line.totalCents,
    })),
    extraCharges: (charge?.extraCharges ?? []).map((c) => ({
      id: c.id,
      description: c.description,
      amountCents: c.amountCents,
    })),
    payments: payments.map((p) => ({
      id: p.id,
      paidOn: p.paidOn,
      method: p.method,
      amountCents: p.amountCents,
      voided: !active.has(p.id),
      voidReason: data.payments.find((v) => v.reversesId === p.id)?.voidReason ?? null,
    })),
  }
}

/** Accounts of the students of a teacher: those in their classes of the month and those in their active groups. */
export function teacherAccountIds(data: AppData, teacherId: string, month: string) {
  const studentIds = new Set<string>()
  for (const s of data.sessions) {
    if (s.teacherId === teacherId && s.date.startsWith(month))
      s.studentIds.forEach((id) => studentIds.add(id))
  }
  for (const g of data.groups) {
    if (g.teacherId === teacherId && g.active) g.studentIds.forEach((id) => studentIds.add(id))
  }
  return new Set(data.students.filter((s) => studentIds.has(s.id)).map((s) => s.accountId))
}

export function teacherPayments(
  data: AppData,
  principal: TeacherPrincipal,
  month: string,
  paymentsEnabled: boolean,
): TeacherPayments {
  const row = buildSettlements(data, `${month}-01`).find((s) => s.teacherId === principal.teacherId)
  const record = data.teacherSettlements.find((s) => s.teacherId === principal.teacherId && s.month === month)
  const accountIds = paymentsEnabled ? teacherAccountIds(data, principal.teacherId, month) : new Set<string>()
  const grouped = paymentsEnabled
    ? teacherGroups(data, principal.teacherId, month, accountIds)
    : { groups: [], others: [] }
  return {
    month,
    paymentsEnabled,
    allowedMethods: data.billing.allowedPaymentMethods,
    settlement: {
      amountCents: row?.totalCents ?? 0,
      sessions: row?.sessions ?? 0,
      hours: row?.hours ?? 0,
      paid: record ? { paidOn: record.paidOn, amountCents: record.amountCents } : null,
    },
    accounts: buildCharges(data, `${month}-01`)
      .filter((c) => accountIds.has(c.account.id))
      .map((c) => ({
        accountId: c.account.id,
        name: c.account.name,
        status: c.status,
        dueCents: c.dueCents,
        paidCents: c.paidCents,
        balanceCents: c.balanceCents,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    ...grouped,
  }
}

/** The students of the active groups of a teacher, group by group; those who only had other classes this month go apart. */
export function teacherGroups(
  data: AppData,
  teacherId: string,
  month: string,
  accountIds: ReadonlySet<string>,
) {
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'es')
  const person = (id: string) => {
    const s = data.students.find((x) => x.id === id)
    if (!s || !accountIds.has(s.accountId)) return null
    return {
      studentId: s.id,
      name: fullName(s),
      accountId: s.accountId,
      accountName: data.accounts.find((a) => a.id === s.accountId)?.name ?? '',
    }
  }
  const inGroups = new Set<string>()
  const groups = data.groups
    .filter((g) => g.teacherId === teacherId && g.active)
    .map((g) => {
      g.studentIds.forEach((id) => inGroups.add(id))
      const club = data.clubs.find((c) => c.id === g.clubId)
      return {
        id: g.id,
        name: g.name,
        clubName: club?.name ?? '',
        weekday: g.weekday,
        start: g.start,
        students: g.studentIds.flatMap((id) => person(id) ?? []).sort(byName),
      }
    })
    .filter((g) => g.students.length > 0)
    .sort(
      (a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start) || a.name.localeCompare(b.name, 'es'),
    )
  const loose = new Set<string>()
  for (const s of data.sessions) {
    if (s.teacherId === teacherId && s.date.startsWith(month))
      s.studentIds.forEach((id) => !inGroups.has(id) && loose.add(id))
  }
  const others = [...loose].flatMap((id) => person(id) ?? []).sort(byName)
  return { groups, others }
}

export function profileOf(data: AppData, principal: Principal): Profile {
  if (principal.role === 'admin') return { role: 'admin', email: principal.email }
  if (principal.role === 'teacher') {
    const teacher = data.teachers.find((t) => t.id === principal.teacherId)
    return {
      role: 'teacher',
      email: principal.email,
      name: teacher ? fullName(teacher) : '',
      phone: teacher?.phone ?? '',
      clubs: (teacher?.clubIds ?? []).flatMap((id) => data.clubs.find((c) => c.id === id)?.name ?? []),
    }
  }
  const self = data.students.find((s) => s.id === principal.studentId)
  const members = self ? [self] : []
  const contact =
    (self?.category === 'child' ? self.guardianPhone || self.phone : self?.phone || self?.guardianPhone) ?? ''
  return {
    role: 'student',
    email: principal.email,
    phone: contact,
    studentId: principal.studentId,
    name: self ? fullName(self) : '',
    accountId: principal.accountId,
    accountName: data.accounts.find((a) => a.id === principal.accountId)?.name ?? '',
    members: members.map((m) => ({ id: m.id, name: fullName(m), category: m.category })),
  }
}
