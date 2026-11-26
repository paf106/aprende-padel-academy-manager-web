import { activePayments } from '@/lib/data/billing'
import { newId } from '@/lib/data/mutations/shared'
import type { AppData, PaymentRecord } from '@/lib/data/types'
import type { RateOverride } from '@/lib/payments/monthly-charge'
import type { RateCatalog } from '@/lib/payments/rates'
import type { BillingSettings } from '@/lib/payments/settings'
import type { TeacherRates } from '@/lib/payments/teacher-pay'

/** Money: the payments ledger, settlements to teachers, rates, billing settings and manual prices. */
export const ledgerMutations = {
  addPayment(state: AppData, payment: Omit<PaymentRecord, 'id'>): AppData {
    return { ...state, payments: [...state.payments, { ...payment, id: newId() }] }
  },
  /** Marks a teacher's month as paid, keeping what was paid. A month can only be paid once. */
  markSettlementPaid(
    state: AppData,
    teacherId: string,
    month: string,
    paidOn: string,
    paid: { amountCents: number; sessions: number; hours: number },
  ): AppData {
    if (paid.amountCents <= 0) return state
    if (state.teacherSettlements.some((s) => s.teacherId === teacherId && s.month === month)) return state
    return {
      ...state,
      teacherSettlements: [...state.teacherSettlements, { id: newId(), teacherId, month, paidOn, ...paid }],
    }
  },
  /** Takes back a settlement marked as paid by mistake. */
  undoSettlement(state: AppData, id: string): AppData {
    return { ...state, teacherSettlements: state.teacherSettlements.filter((s) => s.id !== id) }
  },
  /** Voids a payment with a new entry that points to it. The payment stays in the history. */
  voidPayment(state: AppData, id: string, reason: string): AppData {
    const payment = state.payments.find((p) => p.id === id)
    if (!payment || !activePayments(state.payments).some((p) => p.id === id)) return state
    return {
      ...state,
      payments: [...state.payments, { ...payment, id: newId(), reversesId: id, voidReason: reason.trim() }],
    }
  },
  /** Voids every payment of an account in a month, so the month goes back to unpaid. */
  voidMonthPayments(state: AppData, accountId: string, month: string, reason: string): AppData {
    return activePayments(state.payments)
      .filter((p) => p.accountId === accountId && p.month === month)
      .reduce((current, p) => ledgerMutations.voidPayment(current, p.id, reason), state)
  },
  setCatalog(state: AppData, catalog: RateCatalog): AppData {
    return { ...state, catalog }
  },
  setBilling(state: AppData, billing: BillingSettings): AppData {
    return { ...state, billing }
  },
  setTeacherRates(state: AppData, teacherRates: TeacherRates): AppData {
    return { ...state, teacherRates }
  },
  addOverride(state: AppData, override: Omit<RateOverride, 'id'>): AppData {
    return { ...state, overrides: [...state.overrides, { ...override, id: newId() }] }
  },
  removeOverride(state: AppData, id: string): AppData {
    return { ...state, overrides: state.overrides.filter((o) => o.id !== id) }
  },
}
