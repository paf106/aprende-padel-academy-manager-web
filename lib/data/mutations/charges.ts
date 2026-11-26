import { formatDate } from '@/lib/core/format'
import { newId } from '@/lib/data/mutations/shared'
import type { AppData, Course, ExtraCharge, Session, Student } from '@/lib/data/types'
import { priceCourseEnrollment } from '@/lib/payments/courses'
import { dropInPrice, privateClassPrice, MAX_PRIVATE_STUDENTS } from '@/lib/payments/extras'

/** A single payment per enrolled student, priced with the course price list and its combined offers. */
export function courseCharges(current: AppData, course: Course): ExtraCharge[] {
  const enrolled = course.studentIds
    .map((id) => current.students.find((s) => s.id === id))
    .filter((s): s is Student => Boolean(s))
  const accounts = [...new Set(enrolled.map((s) => s.accountId))]
  return accounts.flatMap((accountId) => {
    const members = enrolled.filter((s) => s.accountId === accountId)
    const pricing = priceCourseEnrollment(
      members.map((s) => ({ id: s.id, birthDate: s.birthDate })),
      current.coursePrices,
      current.catalog.segments,
      course.startsOn,
    )
    return pricing.prices.map((price) => {
      const offer = pricing.offers.find((o) => o.offerId === price.offerId)
      return {
        id: newId(),
        accountId,
        studentId: price.memberId,
        kind: 'course' as const,
        description: `Curso «${course.name}»${offer ? ` · ${offer.name}` : ''}`,
        amountCents: price.amountCents,
        month: course.startsOn.slice(0, 7),
        courseId: course.id,
      }
    })
  })
}

/** The single-class charge of a student added to a class that is not theirs. */
export function dropInCharge(state: AppData, session: Session, student: Student): ExtraCharge {
  return {
    id: newId(),
    accountId: student.accountId,
    studentId: student.id,
    kind: 'drop_in',
    description: `Clase suelta del ${formatDate(session.date)}`,
    amountCents: dropInPrice(state.extras, session.duration),
    month: session.date.slice(0, 7),
    sessionId: session.id,
  }
}

/** Charges of a private class: instructor price per student plus the court, split between the students. */
export function privateCharges(current: AppData, session: Session): ExtraCharge[] {
  if (session.kind !== 'private') return []
  const students = session.studentIds
    .slice(0, MAX_PRIVATE_STUDENTS)
    .map((id) => current.students.find((s) => s.id === id))
    .filter((s): s is Student => Boolean(s))
  if (students.length === 0) return []
  const club = current.clubs.find((c) => c.id === session.clubId)
  const price = privateClassPrice({
    extras: current.extras,
    students: students.length,
    durationMinutes: session.duration,
    courtPricePerHourCents: club?.courtPriceCents ?? 0,
  })
  return students.map((student, index) => ({
    id: newId(),
    accountId: student.accountId,
    studentId: student.id,
    kind: 'private' as const,
    description: `Clase particular del ${formatDate(session.date)}`,
    amountCents: price.perStudentCents[index],
    month: session.date.slice(0, 7),
    sessionId: session.id,
  }))
}
