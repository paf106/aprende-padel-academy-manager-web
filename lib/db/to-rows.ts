import { attendanceOf } from '@/lib/classes/sessions'
import type { AppData, Session } from '@/lib/data/types'
import { type Row, type TableRows, type TableSpec } from '@/lib/db/tables'

const orNull = (value: string | undefined) => (value ? value : null)

const sessionRowsCache = new WeakMap<readonly Session[], { sessions: Row[]; attendees: Row[] }>()

/** Sessions and their attendees are the biggest tables and rarely change: their rows are kept until the array changes. */
function sessionRows(sessions: readonly Session[]) {
  const cached = sessionRowsCache.get(sessions)
  if (cached) return cached
  const rows = {
    sessions: sessions.map((s) => ({
      id: s.id,
      group_id: orNull(s.groupId),
      course_id: orNull(s.courseId),
      kind: s.kind ?? 'group',
      manual: s.manual ?? false,
      series_id: s.seriesId ?? null,
      club_id: s.clubId,
      teacher_id: s.teacherId,
      date: s.date,
      start_time: s.start,
      duration: s.duration,
      category: s.category,
      level: s.level ?? null,
      status: s.status,
      cancel_reason: s.cancelReason ?? null,
      credited_student_ids: s.creditedStudentIds ?? null,
    })),
    attendees: sessions.flatMap((s) =>
      [...new Set(s.studentIds)].map((studentId) => ({
        session_id: s.id,
        student_id: studentId,
        attendance: attendanceOf(s, studentId),
        origin: s.guests?.[studentId] ?? 'group',
      })),
    ),
  }
  sessionRowsCache.set(sessions, rows)
  return rows
}

const rowsCache = new WeakMap<AppData, TableRows>()

/** App data as database rows, without organization_id (the server adds it from the session). */
export function toRows(data: AppData): TableRows {
  const cached = rowsCache.get(data)
  if (cached) return cached
  const rows = buildRows(data)
  rowsCache.set(data, rows)
  return rows
}

function buildRows(data: AppData): TableRows {
  const rows: TableRows = {}
  const put = (schema: TableSpec['schema'], table: string, list: Row[]) => {
    rows[`${schema}.${table}`] = list
  }

  put(
    'core',
    'clubs',
    data.clubs.map((c) => ({
      id: c.id,
      name: c.name,
      address: c.address,
      city: c.city,
      postal_code: c.postalCode,
      courts: c.courts,
      court_price_cents: c.courtPriceCents,
      color: c.color,
      photo: c.photo,
      phone: c.phone,
      website: c.website,
      maps_url: c.mapsUrl,
      amenities: c.amenities,
      opening_hours: c.openingHours,
      active: c.active,
    })),
  )
  put(
    'core',
    'club_closures',
    data.closures.map((c) => ({
      id: c.id,
      club_id: orNull(c.clubId),
      starts_on: c.from,
      ends_on: c.to,
      reason: c.reason,
    })),
  )
  put(
    'core',
    'teachers',
    data.teachers.map((t) => ({
      id: t.id,
      first_name: t.firstName,
      last_name: t.lastName,
      email: t.email,
      phone: t.phone,
      active: t.active,
    })),
  )
  put(
    'core',
    'teacher_clubs',
    data.teachers.flatMap((t) => t.clubIds.map((clubId) => ({ teacher_id: t.id, club_id: clubId }))),
  )
  put(
    'core',
    'billing_accounts',
    data.accounts.map((a) => ({ id: a.id, name: a.name })),
  )
  put(
    'core',
    'students',
    data.students.map((s) => ({
      id: s.id,
      first_name: s.firstName,
      last_name: s.lastName,
      birth_date: s.birthDate,
      gender: s.gender,
      category: s.category,
      level: s.level,
      club_id: s.clubId,
      email: s.email,
      phone: s.phone,
      account_id: s.accountId,
      active: s.active,
      guardian_name: s.guardianName,
      guardian_phone: s.guardianPhone,
      needs_review: s.needsReview,
    })),
  )
  put(
    'core',
    'student_clubs',
    data.students.flatMap((s) =>
      [...new Set(s.extraClubIds)].map((clubId) => ({ student_id: s.id, club_id: clubId })),
    ),
  )

  put(
    'payments',
    'age_segments',
    data.catalog.segments.map((s) => ({ id: s.id, name: s.name, min_age: s.minAge, max_age: s.maxAge })),
  )
  put(
    'payments',
    'individual_rates',
    data.catalog.rates.map((r) => ({
      segment_id: r.segmentId,
      classes_per_week: r.classesPerWeek,
      monthly_cents: r.monthlyCents,
    })),
  )
  const offerRow = (scope: 'monthly' | 'course') => (o: AppData['catalog']['offers'][number]) => ({
    id: o.id,
    scope,
    name: o.name,
    classes_per_week: o.classesPerWeek,
    price_cents: o.priceCents,
    active: o.active,
    composition: o.composition.map((slot) => ({ count: slot.count, segmentIds: slot.segmentIds })),
  })
  put('payments', 'pack_offers', [
    ...data.catalog.offers.map(offerRow('monthly')),
    ...data.coursePrices.offers.map(offerRow('course')),
  ])
  put(
    'payments',
    'course_rates',
    data.coursePrices.rates.map((r) => ({ segment_id: r.segmentId, price_cents: r.priceCents })),
  )
  const b = data.billing
  put('payments', 'billing_settings', [
    {
      included_per_weekly_class: b.includedPerWeeklyClass,
      credit_reasons: b.creditReasons,
      leave_notice_days: b.leaveNoticeDays,
      allowed_payment_methods: b.allowedPaymentMethods,
    },
  ])
  put('payments', 'extra_rates', [
    {
      drop_in_cents: data.extras.dropInCents,
      private_one_cents: data.extras.privateOneCents,
      private_two_cents: data.extras.privateTwoCents,
      private_min_age: data.extras.privateMinAge,
    },
  ])
  put(
    'payments',
    'teacher_pay_rates',
    (['adult', 'child'] as const).map((category) => ({
      category,
      threshold: data.teacherRates[category].threshold,
      below_cents: data.teacherRates[category].belowCents,
      at_or_above_cents: data.teacherRates[category].atOrAboveCents,
    })),
  )

  put('classes', 'settings', [{ season_end: data.seasonEnd }])
  put(
    'classes',
    'groups',
    data.groups.map((g) => ({
      id: g.id,
      name: g.name,
      club_id: g.clubId,
      teacher_id: g.teacherId,
      category: g.category,
      level: g.level,
      weekday: g.weekday,
      start_time: g.start,
      duration: g.duration,
      starts_on: g.startsOn,
      ends_on: orNull(g.endsOn),
      active: g.active,
    })),
  )
  put(
    'classes',
    'group_members',
    data.groups.flatMap((g) =>
      [...new Set(g.studentIds)].map((studentId) => ({
        group_id: g.id,
        student_id: studentId,
        joined_on: g.memberSince?.[studentId] ?? null,
      })),
    ),
  )
  put(
    'classes',
    'courses',
    data.courses.map((c) => ({
      id: c.id,
      name: c.name,
      club_id: c.clubId,
      teacher_id: c.teacherId,
      category: c.category,
      level: c.level,
      starts_on: c.startsOn,
      ends_on: c.endsOn,
      weekdays: c.weekdays,
      start_time: c.start,
      duration: c.duration,
      active: c.active,
    })),
  )
  put(
    'classes',
    'course_enrollments',
    data.courses.flatMap((c) =>
      [...new Set(c.studentIds)].map((studentId) => ({ course_id: c.id, student_id: studentId })),
    ),
  )
  const sessionTables = sessionRows(data.sessions)
  put('classes', 'sessions', sessionTables.sessions)
  put('classes', 'session_attendees', sessionTables.attendees)

  put(
    'payments',
    'rate_overrides',
    data.overrides.map((o) => ({
      id: o.id,
      scope: o.scope,
      target_id: o.targetId,
      amount_cents: o.amountCents,
      reason: o.reason,
      from_month: o.from,
      to_month: o.to,
    })),
  )
  put(
    'payments',
    'payments',
    data.payments.map((p) => ({
      id: p.id,
      account_id: p.accountId,
      month: p.month,
      amount_cents: p.amountCents,
      method: p.method,
      paid_on: p.paidOn,
      reverses_id: p.reversesId ?? null,
      void_reason: p.voidReason ?? '',
    })),
  )
  put(
    'payments',
    'teacher_settlements',
    data.teacherSettlements.map((s) => ({
      id: s.id,
      teacher_id: s.teacherId,
      month: s.month,
      paid_on: s.paidOn,
      amount_cents: s.amountCents,
      sessions: s.sessions,
      hours: s.hours,
    })),
  )
  put(
    'payments',
    'extra_charges',
    data.extraCharges.map((c) => ({
      id: c.id,
      account_id: c.accountId,
      student_id: c.studentId,
      kind: c.kind,
      description: c.description,
      amount_cents: c.amountCents,
      month: c.month,
      session_id: c.sessionId ?? null,
      course_id: c.courseId ?? null,
    })),
  )
  return rows
}
