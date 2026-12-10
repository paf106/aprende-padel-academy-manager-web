'use client'

import { paymentStatusLabels } from '@/lib/core/labels'
import { SettlementsTab } from './settlements-tab'
import { ProfitabilityTab } from './profitability-tab'
import { Download } from 'lucide-react'
import { useMemo, useState, useDeferredValue } from 'react'
import { Button } from '@/components/ds/button'
import { FilterBar } from '@/components/ds/filter-bar'
import { clubFilter } from '@/components/crud/filters'
import { PageContainer, PageToolbar } from '@/components/ds/page-header'
import { Tabs, tabPanelProps } from '@/components/ds/tabs'
import { formatHours, plural } from '@/lib/core/format'
import { centsToInput } from '@/lib/core/money'
import {
  buildCharges,
  buildSettlements,
  chargesOfClub,
  groupProfitability,
  pendingSettlements,
} from '@/lib/data/billing'
import { useAppData } from '@/lib/data/provider'
import { ChargesTab } from './charges-tab'
import { downloadCsv } from '@/lib/ui/download-csv'
import { rememberInUrl } from '@/lib/ui/url-state'
import { MonthPicker, monthLabel } from './month-picker'
import dynamic from 'next/dynamic'
import { Skeleton } from '@/components/ds/skeleton'

// The rates screen is big and only one tab shows it: it is downloaded when that tab opens.
const RatesTab = dynamic(() => import('./rates-tab').then((m) => m.RatesTab), {
  loading: () => <Skeleton className="h-80" />,
})

export type PaymentsTab = 'charges' | 'teachers' | 'rates' | 'profitability'

export function PaymentsView({
  today,
  initialMonth,
  initialClub,
  initialTab,
  initialQuery,
  initialStatus,
}: {
  today: string
  initialMonth: string
  initialClub: string
  initialTab: PaymentsTab
  initialQuery: string
  initialStatus: string
}) {
  const demo = useAppData()
  const [tab, setTab] = useState<PaymentsTab>(initialTab)
  // The tab bar answers at once; the heavy panel follows without holding the sliding pill back.
  const shownTab = useDeferredValue(tab)
  const [month, setMonth] = useState(initialMonth)
  const [clubChoice, setClubChoice] = useState(initialClub)
  const club = demo.activeClubs.some((c) => c.id === clubChoice) ? clubChoice : ''
  // The billing functions read the month from a date, so the first day of the chosen month stands for it.
  const monthStart = `${month}-01`

  const allCharges = useMemo(() => buildCharges(demo, monthStart), [demo, monthStart])
  const charges = useMemo(() => chargesOfClub(demo, allCharges, club), [demo, allCharges, club])
  const settlements = useMemo(() => buildSettlements(demo, monthStart, club), [demo, monthStart, club])
  const profitability = useMemo(
    () => groupProfitability(demo, monthStart, allCharges, club),
    [demo, monthStart, allCharges, club],
  )

  const chooseTab = (next: PaymentsTab) => {
    setTab(next)
    rememberInUrl('view', next === 'charges' ? '' : next)
  }
  const unpaidAccounts = charges.filter((c) => c.balanceCents > 0).length
  const pendingSettlementCount = pendingSettlements(demo, settlements, month).length
  const chooseMonth = (next: string) => {
    setMonth(next)
    rememberInUrl('month', next)
  }
  const chooseClub = (next: string) => {
    setClubChoice(next)
    rememberInUrl('club', next)
  }

  const clubFilterDef = clubFilter(demo.activeClubs)
  const clubBar = (
    <div className="flex flex-wrap items-center gap-2">
      <FilterBar
        filters={[clubFilterDef]}
        values={{ club }}
        onChange={(_key, value) => chooseClub(value)}
        onClear={() => chooseClub('')}
      />
    </div>
  )

  const exportCsv = () => {
    if (tab === 'teachers') {
      downloadCsv(`liquidaciones-${month}.csv`, [
        ['Profesor', 'Clases', 'Horas', 'Total'],
        ...settlements.map((s) => [s.name, s.sessions, formatHours(s.hours), centsToInput(s.totalCents)]),
      ])
    } else {
      downloadCsv(`cobros-${month}.csv`, [
        ['Cuenta', 'A cobrar', 'Pagado', 'Pendiente', 'Estado'],
        ...charges.map((c) => [
          c.account.name,
          centsToInput(c.dueCents),
          centsToInput(c.paidCents),
          centsToInput(c.balanceCents),
          paymentStatusLabels[c.status],
        ]),
      ])
    }
  }

  return (
    <PageContainer>
      <PageToolbar
        title="Pagos"
        actions={
          <>
            <MonthPicker month={month} currentMonth={today.slice(0, 7)} onChange={chooseMonth} />
            {tab === 'charges' || tab === 'teachers' ? (
              <Button
                variant="secondary"
                onClick={exportCsv}
                aria-label="Exportar CSV"
                className="max-sm:hidden"
              >
                <Download size={16} aria-hidden="true" />
                <span className="hidden sm:inline">Exportar CSV</span>
              </Button>
            ) : null}
          </>
        }
      >
        <Tabs
          label="Sección"
          panelId="payments-panel"
          value={tab}
          onChange={(v) => chooseTab(v as PaymentsTab)}
          tabs={[
            { value: 'charges', label: 'Cobros' },
            { value: 'teachers', label: 'Liquidaciones' },
            { value: 'rates', label: 'Tarifas' },
            { value: 'profitability', label: 'Rentabilidad' },
          ]}
        />
      </PageToolbar>

      {tab === 'charges' || tab === 'teachers' ? (
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Cierre de {monthLabel(month)}:</span>
          <button
            type="button"
            onClick={() => chooseTab('charges')}
            className="cursor-pointer underline-offset-2 hover:underline"
          >
            {unpaidAccounts === 0
              ? 'todos los cobros al día'
              : plural(unpaidAccounts, 'cuenta por cobrar', 'cuentas por cobrar')}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => chooseTab('teachers')}
            className="cursor-pointer underline-offset-2 hover:underline"
          >
            {pendingSettlementCount === 0
              ? 'liquidaciones al día'
              : plural(pendingSettlementCount, 'liquidación por pagar', 'liquidaciones por pagar')}
          </button>
        </p>
      ) : null}
      <div key={shownTab} {...tabPanelProps('payments-panel', shownTab)} className="flex flex-col gap-5">
        {shownTab === 'charges' ? (
          <ChargesTab
            month={month}
            today={today}
            charges={charges}
            clubFilter={clubFilterDef}
            club={club}
            onClubChange={chooseClub}
            initialQuery={initialQuery}
            initialStatus={initialStatus}
          />
        ) : null}

        {shownTab === 'teachers' ? (
          <SettlementsTab month={month} today={today} settlements={settlements} clubBar={clubBar} />
        ) : null}

        {shownTab === 'rates' ? <RatesTab month={month} /> : null}

        {shownTab === 'profitability' ? (
          <ProfitabilityTab profitability={profitability} clubBar={clubBar} />
        ) : null}
      </div>
    </PageContainer>
  )
}
