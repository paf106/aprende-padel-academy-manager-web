import { activePayments } from '@/lib/data/billing'
import type { AppData, PaymentRecord } from '@/lib/data/types'
import { teacherAccountIds } from '@/lib/services/views'
import type { ApiContext } from '@/lib/api/context'

export function toPayment(data: AppData, record: PaymentRecord) {
  const active = new Set(activePayments(data.payments).map((p) => p.id))
  const reversal = data.payments.find((p) => p.reversesId === record.id)
  return {
    id: record.id,
    accountId: record.accountId,
    month: record.month,
    amountCents: record.amountCents,
    currency: 'EUR' as const,
    method: record.method,
    paidOn: record.paidOn,
    voided: !record.reversesId && !active.has(record.id),
    voidReason: record.reversesId ? (record.voidReason ?? null) : (reversal?.voidReason ?? null),
    reversesId: record.reversesId ?? null,
    createdBy: record.createdByEmail ?? null,
  }
}

/** The module can be switched off per academy; nobody reads or writes payments then. */
export const requirePayments = (ctx: ApiContext) => ctx.requireModule('payments')

/** Accounts the caller can see payments of: a student their own, a teacher those of their students, an admin all. */
export function visibleAccounts(
  ctx: ApiContext,
  data: AppData,
  forMonth: string,
): (accountId: string) => boolean {
  const principal = ctx.principal
  if (principal.role === 'student') return (id) => id === principal.accountId
  if (principal.role === 'teacher') {
    const ids = teacherAccountIds(data, principal.teacherId, forMonth)
    return (id) => ids.has(id)
  }
  return () => true
}
