import type { AppData } from '@/lib/data/types'
import { formatDate } from '@/lib/core/format'
import { z } from 'zod'
import { durationSchema } from '@/lib/classes/durations'
import { dateField, timeField } from '@/lib/core/validation'
import { defaultCapacity } from '@/lib/classes/capacity'
import { expandClosedDays } from '@/lib/classes/closures'
import { slotsOverlap } from '@/lib/classes/sessions'
import { addDays, isoWeekday } from '@/lib/core/calendar-nav'
import { studentCategories, studentLevels, type StudentCategory, type ClassDuration } from '@/lib/core/types'

export const courseSchema = z
  .object({
    name: z.string().trim().min(1, 'Indica el nombre del curso'),
    clubId: z.string().min(1, 'Elige la sede'),
    teacherId: z.string().min(1, 'Elige el profesor'),
    category: z.enum(studentCategories),
    level: z.enum(studentLevels),
    startsOn: dateField('Indica la fecha de inicio'),
    endsOn: dateField('Indica la fecha de fin'),
    weekdays: z.array(z.number().int().min(1).max(7)).min(1, 'Elige al menos un día de la semana'),
    start: timeField('Indica la hora'),
    duration: durationSchema,
    studentIds: z.array(z.string()),
  })
  .superRefine((value, context) => {
    if (value.endsOn && value.endsOn < value.startsOn) {
      context.addIssue({
        code: 'custom',
        path: ['endsOn'],
        message: 'La fecha de fin no puede ser anterior al inicio',
      })
    }
    if (value.studentIds.length > defaultCapacity[value.category]) {
      context.addIssue({
        code: 'custom',
        path: ['studentIds'],
        message: `Máximo ${defaultCapacity[value.category]} alumnos en este curso`,
      })
    }
  })

export type CourseInput = z.infer<typeof courseSchema>

export const emptyCourseInput: CourseInput = {
  name: '',
  clubId: '',
  teacherId: '',
  category: 'adult',
  level: 'starter',
  startsOn: '',
  endsOn: '',
  weekdays: [1, 2, 3, 4],
  start: '19:00',
  duration: 60,
  studentIds: [],
}

type CourseSchedule = Pick<CourseInput, 'startsOn' | 'endsOn' | 'weekdays' | 'start' | 'duration'>
export type CourseSlot = { date: string; start: string; duration: ClassDuration }

const MAX_COURSE_DAYS = 120

/** Every class of a course: the chosen weekdays between its dates, skipping closed days. */
export function generateCourseSlots(
  course: CourseSchedule,
  closedDays: readonly string[] = [],
): CourseSlot[] {
  if (!course.startsOn || !course.endsOn || course.endsOn < course.startsOn) return []
  const slots: CourseSlot[] = []
  let date = course.startsOn
  for (let i = 0; i < MAX_COURSE_DAYS && date <= course.endsOn; i++, date = addDays(date, 1)) {
    if (course.weekdays.includes(isoWeekday(date)) && !closedDays.includes(date)) {
      slots.push({ date, start: course.start, duration: course.duration })
    }
  }
  return slots
}

type ExistingSession = { date: string; start: string; duration: number; teacherId: string; status: string }

/** Rules that need other data: teacher overlaps on any class of the course. Adults and children can share a course. */
export function courseConflicts(input: {
  teacherId: string
  category: StudentCategory
  slots: readonly CourseSlot[]
  students: readonly { category: StudentCategory }[]
  existing: readonly ExistingSession[]
}) {
  const errors: Record<string, string> = {}
  for (const slot of input.slots) {
    const clash = input.existing.find(
      (s) => s.teacherId === input.teacherId && s.status !== 'cancelled' && slotsOverlap(slot, s),
    )
    if (clash) {
      errors.start = `El profesor ya tiene una clase el ${formatDate(slot.date)} a esa hora`
      break
    }
  }
  return errors
}

export function courseUsage(state: Pick<AppData, 'sessions'>, courseId: string) {
  return {
    completedSessions: state.sessions.filter((s) => s.courseId === courseId && s.status === 'completed')
      .length,
  }
}

export function courseDeletionBlockers(usage: { completedSessions: number }) {
  return usage.completedSessions > 0
    ? [
        `Tiene ${usage.completedSessions} ${usage.completedSessions === 1 ? 'clase terminada' : 'clases terminadas'}`,
      ]
    : []
}

/**
 * Everything the data must allow before a course is saved, as messages by field (none: it can be saved). The panel and the
 * API both ask this, so they never disagree.
 */
export function checkCourse(
  data: Pick<AppData, 'closures' | 'students' | 'sessions'>,
  input: CourseInput,
  courseId?: string,
): Record<string, string> {
  const slots = generateCourseSlots(input, expandClosedDays(data.closures, input.clubId))
  if (slots.length === 0) return { weekdays: 'Ningún día del curso cae en las fechas elegidas' }
  return courseConflicts({
    teacherId: input.teacherId,
    category: input.category,
    slots,
    students: data.students.filter((s) => input.studentIds.includes(s.id)),
    existing: data.sessions.filter((s) => s.courseId !== courseId),
  })
}
