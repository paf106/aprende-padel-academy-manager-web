import { defaultSeasonEnd } from '@/lib/classes/group-sessions'
import { todayInOrg } from '@/lib/core/dates'
import { aprendePadelExtras } from '@/lib/payments/extras'
import { defaultBillingSettings } from '@/lib/payments/settings'
import { defaultTeacherRates } from '@/lib/payments/teacher-pay'
import type { AppData, Session } from '@/lib/data/types'
import { type Row, type TableRows } from '@/lib/db/tables'

const time = (value: unknown) => String(value ?? '').slice(0, 5)

const memberSinceOf = (rows: Row[]) => {
  const since = Object.fromEntries(
    rows.filter((r) => r.joined_on).map((r) => [r.student_id, r.joined_on as string]),
  )
  return Object.keys(since).length > 0 ? since : undefined
}

/** Database rows as app data. Missing singleton rows fall back to sensible defaults. */
export function fromRows(rows: TableRows): AppData {
  const get = (key: string) => rows[key] ?? []
  const group = <T extends Row>(list: T[], by: string) => {
    const map = new Map<string, T[]>()
    for (const row of list) map.set(row[by], [...(map.get(row[by]) ?? []), row])
    return map
  }

  const teacherClubs = group(get('core.teacher_clubs'), 'teacher_id')
  const studentClubs = group(get('core.student_clubs'), 'student_id')
  const groupMembers = group(get('classes.group_members'), 'group_id')
  const enrollments = group(get('classes.course_enrollments'), 'course_id')
  const attendees = group(get('classes.session_attendees'), 'session_id')

  const offers = (scope: string) =>
    get('payments.pack_offers')
      .filter((o) => o.scope === scope)
      .map((o) => ({
        id: o.id,
        name: o.name,
        classesPerWeek: o.classes_per_week,
        priceCents: o.price_cents,
        active: o.active,
        composition: o.composition,
      }))

  const billingRow = get('payments.billing_settings')[0]
  const extrasRow = get('payments.extra_rates')[0]
  const rates = { ...defaultTeacherRates }
  for (const row of get('payments.teacher_pay_rates')) {
    rates[row.category as 'adult' | 'child'] = {
      threshold: row.threshold,
      belowCents: row.below_cents,
      atOrAboveCents: row.at_or_above_cents,
    }
  }

  return {
    clubs: get('core.clubs').map((c) => ({
      id: c.id,
      name: c.name,
      address: c.address,
      city: c.city,
      postalCode: c.postal_code,
      color: c.color,
      courts: c.courts,
      courtPriceCents: c.court_price_cents,
      photo: c.photo,
      phone: c.phone ?? '',
      website: c.website ?? '',
      mapsUrl: c.maps_url ?? '',
      amenities: c.amenities ?? [],
      openingHours: c.opening_hours ?? {},
      active: c.active,
    })),
    closures: get('core.club_closures').map((c) => ({
      id: c.id,
      clubId: c.club_id ?? '',
      from: c.starts_on,
      to: c.ends_on,
      reason: c.reason,
    })),
    teachers: get('core.teachers').map((t) => ({
      id: t.id,
      firstName: t.first_name,
      lastName: t.last_name,
      email: t.email,
      phone: t.phone,
      clubIds: (teacherClubs.get(t.id) ?? []).map((r) => r.club_id),
      active: t.active,
    })),
    accounts: get('core.billing_accounts').map((a) => ({ id: a.id, name: a.name })),
    students: get('core.students').map((s) => ({
      id: s.id,
      firstName: s.first_name,
      lastName: s.last_name,
      gender: s.gender,
      category: s.category,
      level: s.level,
      birthDate: s.birth_date,
      clubId: s.club_id,
      extraClubIds: (studentClubs.get(s.id) ?? []).map((r) => r.club_id),
      email: s.email,
      phone: s.phone,
      accountId: s.account_id,
      active: s.active,
      guardianName: s.guardian_name,
      guardianPhone: s.guardian_phone,
      needsReview: s.needs_review,
    })),
    groups: get('classes.groups').map((g) => ({
      id: g.id,
      name: g.name,
      clubId: g.club_id,
      teacherId: g.teacher_id,
      category: g.category,
      level: g.level,
      weekday: g.weekday,
      start: time(g.start_time),
      duration: g.duration,
      startsOn: g.starts_on,
      endsOn: g.ends_on ?? '',
      active: g.active,
      studentIds: (groupMembers.get(g.id) ?? []).map((r) => r.student_id),
      memberSince: memberSinceOf(groupMembers.get(g.id) ?? []),
    })),
    courses: get('classes.courses').map((c) => ({
      id: c.id,
      name: c.name,
      clubId: c.club_id,
      teacherId: c.teacher_id,
      category: c.category,
      level: c.level,
      startsOn: c.starts_on,
      endsOn: c.ends_on,
      weekdays: c.weekdays,
      start: time(c.start_time),
      duration: c.duration,
      active: c.active,
      studentIds: (enrollments.get(c.id) ?? []).map((r) => r.student_id),
    })),
    sessions: get('classes.sessions').map((s): Session => {
      const list = attendees.get(s.id) ?? []
      const guests: NonNullable<Session['guests']> = {}
      for (const a of list) if (a.origin !== 'group') guests[a.student_id] = a.origin
      return {
        id: s.id,
        groupId: s.group_id ?? '',
        courseId: s.course_id ?? undefined,
        kind: s.kind,
        manual: s.manual || undefined,
        seriesId: s.series_id ?? undefined,
        clubId: s.club_id,
        teacherId: s.teacher_id,
        date: s.date,
        start: time(s.start_time),
        duration: s.duration,
        category: s.category,
        level: s.level ?? undefined,
        status: s.status,
        cancelReason: s.cancel_reason ?? undefined,
        creditedStudentIds: s.credited_student_ids ?? undefined,
        studentIds: list.map((a) => a.student_id),
        attendance: Object.fromEntries(list.map((a) => [a.student_id, a.attendance])),
        guests: Object.keys(guests).length > 0 ? guests : undefined,
      }
    }),
    catalog: {
      segments: get('payments.age_segments').map((s) => ({
        id: s.id,
        name: s.name,
        minAge: s.min_age,
        maxAge: s.max_age ?? null,
      })),
      rates: get('payments.individual_rates').map((r) => ({
        segmentId: r.segment_id,
        classesPerWeek: r.classes_per_week,
        monthlyCents: r.monthly_cents,
      })),
      offers: offers('monthly'),
    },
    coursePrices: {
      rates: get('payments.course_rates').map((r) => ({
        segmentId: r.segment_id,
        priceCents: r.price_cents,
      })),
      offers: offers('course'),
    },
    billing: billingRow
      ? {
          includedPerWeeklyClass: billingRow.included_per_weekly_class,
          creditReasons: billingRow.credit_reasons,
          leaveNoticeDays: billingRow.leave_notice_days,
          allowedPaymentMethods: billingRow.allowed_payment_methods,
        }
      : defaultBillingSettings,
    extras: extrasRow
      ? {
          dropInCents: extrasRow.drop_in_cents,
          privateOneCents: extrasRow.private_one_cents,
          privateTwoCents: extrasRow.private_two_cents,
          privateMinAge: extrasRow.private_min_age,
        }
      : aprendePadelExtras,
    teacherRates: rates,
    seasonEnd: get('classes.settings')[0]?.season_end ?? defaultSeasonEnd(todayInOrg()),
    overrides: get('payments.rate_overrides').map((o) => ({
      id: o.id,
      scope: o.scope,
      targetId: o.target_id,
      amountCents: o.amount_cents,
      reason: o.reason,
      from: o.from_month,
      to: o.to_month,
    })),
    payments: get('payments.payments').map((p) => ({
      id: p.id,
      accountId: p.account_id,
      month: p.month,
      amountCents: p.amount_cents,
      method: p.method,
      paidOn: p.paid_on,
      reversesId: p.reverses_id ?? undefined,
      voidReason: p.void_reason || undefined,
      createdByEmail: p.created_by_email || undefined,
    })),
    teacherSettlements: get('payments.teacher_settlements').map((s) => ({
      id: s.id,
      teacherId: s.teacher_id,
      month: s.month,
      paidOn: s.paid_on,
      amountCents: s.amount_cents,
      sessions: s.sessions,
      hours: Number(s.hours),
      createdByEmail: s.created_by_email || undefined,
    })),
    extraCharges: get('payments.extra_charges').map((c) => ({
      id: c.id,
      accountId: c.account_id,
      studentId: c.student_id,
      kind: c.kind,
      description: c.description,
      amountCents: c.amount_cents,
      month: c.month,
      sessionId: c.session_id ?? undefined,
      courseId: c.course_id ?? undefined,
    })),
  }
}
