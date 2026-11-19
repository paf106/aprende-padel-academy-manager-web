import { isMonth, localTodayInTimeZone } from '@/lib/core/dates'
import { PaymentsView, type PaymentsTab } from '@/app/(admin)/payments/payments-view'
import { requireModule } from '@/lib/enabled-modules'

export const metadata = { title: 'Pagos | AprendePadel' }

const tabs = ['charges', 'teachers', 'rates', 'profitability'] as const

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; month?: string; club?: string }>
}) {
  await requireModule('payments')
  const { view, month, club } = await searchParams
  const today = localTodayInTimeZone('Europe/Madrid')
  return (
    <PaymentsView
      today={today}
      initialMonth={isMonth(month ?? '') ? month! : today.slice(0, 7)}
      initialClub={club ?? ''}
      initialTab={(tabs as readonly string[]).includes(view ?? '') ? (view as PaymentsTab) : 'charges'}
    />
  )
}
