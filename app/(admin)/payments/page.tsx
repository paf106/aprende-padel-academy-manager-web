import { oneOf } from '@/lib/core/url-state'
import { isMonth, localTodayInTimeZone } from '@/lib/core/dates'
import { PaymentsView, type PaymentsTab } from '@/app/(admin)/payments/payments-view'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Pagos | AprendePadel' }

const tabs = ['charges', 'teachers', 'rates', 'profitability'] as const

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; month?: string; club?: string; q?: string; status?: string }>
}) {
  await requireModule('payments')
  const { view, month, club, q, status } = await searchParams
  const today = localTodayInTimeZone('Europe/Madrid')
  return (
    <PaymentsView
      today={today}
      initialMonth={month && isMonth(month) ? month : today.slice(0, 7)}
      initialClub={club ?? ''}
      initialQuery={(q ?? '').slice(0, 80)}
      initialStatus={oneOf(status, ['paid', 'partial', 'pending', 'none'] as const) ?? ''}
      initialTab={(tabs as readonly string[]).includes(view ?? '') ? (view as PaymentsTab) : 'charges'}
    />
  )
}
