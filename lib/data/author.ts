import type { AppData } from '@/lib/data/types'

/**
 * Payments and settlements remember who entered them; the database fills that in from the session. The screen knows
 * the same email, so it stamps new entries itself and does not need to reload everything to read it back.
 */
export function stampAuthor(previous: AppData, next: AppData, email: string | undefined): AppData {
  if (!email || next === previous) return next
  const stampPayments = next.payments !== previous.payments
  const stampSettlements = next.teacherSettlements !== previous.teacherSettlements
  if (!stampPayments && !stampSettlements) return next
  const knownPayments = new Set(previous.payments.map((p) => p.id))
  const knownSettlements = new Set(previous.teacherSettlements.map((s) => s.id))
  return {
    ...next,
    payments: stampPayments
      ? next.payments.map((p) =>
          !knownPayments.has(p.id) && !p.createdByEmail ? { ...p, createdByEmail: email } : p,
        )
      : next.payments,
    teacherSettlements: stampSettlements
      ? next.teacherSettlements.map((s) =>
          !knownSettlements.has(s.id) && !s.createdByEmail ? { ...s, createdByEmail: email } : s,
        )
      : next.teacherSettlements,
  }
}
