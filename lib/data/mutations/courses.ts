import { expandClosedDays } from '@/lib/classes/closures'
import { generateCourseSlots, type CourseInput } from '@/lib/classes/course-schema'
import { courseCharges } from '@/lib/data/mutations/charges'
import { newId, today } from '@/lib/data/mutations/shared'
import type { AppData, Course, Session } from '@/lib/data/types'
import type { CoursePrices } from '@/lib/payments/courses'

/** Courses and their prices. */
export const courseMutations = {
  createCourse(state: AppData, input: CourseInput): AppData {
    const course: Course = { ...input, id: newId(), active: true }
    return {
      ...state,
      courses: [...state.courses, course],
      sessions: [...state.sessions, ...courseSessions(state, course)],
      extraCharges: [...state.extraCharges, ...courseCharges(state, course)],
    }
  },
  updateCourse(state: AppData, id: string, input: CourseInput): AppData {
    const current = state.courses.find((c) => c.id === id)
    if (!current) return state
    return rebuildCourse(state, { ...current, ...input })
  },
  setCourseActive(state: AppData, id: string, active: boolean): AppData {
    const current = state.courses.find((c) => c.id === id)
    if (!current) return state
    return rebuildCourse(state, { ...current, active })
  },
  deleteCourse(state: AppData, id: string): AppData {
    return {
      ...state,
      courses: state.courses.filter((c) => c.id !== id),
      sessions: state.sessions.filter((s) => s.courseId !== id || s.status !== 'pending'),
      extraCharges: state.extraCharges.filter((c) => c.courseId !== id),
    }
  },
  setCoursePrices(state: AppData, coursePrices: CoursePrices): AppData {
    return {
      ...state,
      coursePrices,
      extraCharges: [
        ...state.extraCharges.filter((c) => c.kind !== 'course'),
        ...state.courses
          .filter((c) => c.active)
          .flatMap((course) => courseCharges({ ...state, coursePrices }, course)),
      ],
    }
  },
}

function rebuildCourse(state: AppData, course: Course): AppData {
  return {
    ...state,
    courses: state.courses.map((c) => (c.id === course.id ? course : c)),
    sessions: replaceCourseSessions(state, course),
    extraCharges: [
      ...state.extraCharges.filter((c) => c.courseId !== course.id),
      ...(course.active ? courseCharges(state, course) : []),
    ],
  }
}

function courseSessions(current: AppData, course: Course): Session[] {
  if (!course.active) return []
  const closed = expandClosedDays(current.closures, course.clubId)
  return generateCourseSlots(course, closed).map((slot) => ({
    id: newId(),
    groupId: '',
    courseId: course.id,
    clubId: course.clubId,
    teacherId: course.teacherId,
    date: slot.date,
    start: slot.start,
    duration: slot.duration,
    category: course.category,
    level: course.level,
    status: 'pending' as const,
    studentIds: course.studentIds,
  }))
}

/** Pending classes from today on are rebuilt from the course; finished and past classes stay untouched. */
function replaceCourseSessions(current: AppData, course: Course): Session[] {
  const from = today()
  const kept = current.sessions.filter(
    (s) => s.courseId !== course.id || s.date < from || s.status !== 'pending',
  )
  const added = courseSessions(current, course).filter(
    (next) => next.date >= from && !kept.some((s) => s.courseId === course.id && s.date === next.date),
  )
  return [...kept, ...added]
}
