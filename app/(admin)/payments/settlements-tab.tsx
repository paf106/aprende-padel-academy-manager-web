'use client'

import { useState, type ReactNode } from 'react'
import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { SettlementStatusBadge } from '@/components/ds/badge'
import { Button } from '@/components/ds/button'
import { Card } from '@/components/ds/card'
import { DataTable } from '@/components/ds/data-table'
import { TextField } from '@/components/ds/field'
import { useToast } from '@/components/ds/toast'
import { formatDate, formatHours } from '@/lib/core/format'
import { formatMoney } from '@/lib/core/money'
import type { TeacherSettlementRow } from '@/lib/data/billing'
import { settlementRecord } from '@/lib/data/billing'
import { settlementError } from '@/lib/data/ledger-rules'
import { useAppData } from '@/lib/data/provider'
import { monthLabel } from './month-picker'

type Settling = { teacherId: string; name: string; amountCents: number; sessions: number; hours: number }

/** What each teacher earned in the month, and the dialogs to mark it paid or undo it. */
export function SettlementsTab({
  month,
  today,
  settlements,
  clubBar,
}: {
  month: string
  today: string
  settlements: readonly TeacherSettlementRow[]
  clubBar: ReactNode
}) {
  const toast = useToast()
  const demo = useAppData()
  const [settling, setSettling] = useState<Settling | null>(null)
  const [paidOn, setPaidOn] = useState(today)
  const [settleError, setSettleError] = useState('')
  const [undoing, setUndoing] = useState<string | null>(null)
  const undoingRecord = demo.teacherSettlements.find((r) => r.id === undoing)

  return (
    <>
      {clubBar}
      <Card>
        <DataTable
          rows={settlements}
          rowKey={(s) => s.teacherId}
          columns={[
            {
              key: 'name',
              header: 'Profesor',
              cell: (s) => <span className="font-medium">{s.name}</span>,
            },
            { key: 'sessions', header: 'Clases terminadas', align: 'right', cell: (s) => s.sessions },
            { key: 'hours', header: 'Horas', align: 'right', cell: (s) => formatHours(s.hours) },
            {
              key: 'total',
              header: 'Total',
              align: 'right',
              cell: (s) => <span className="font-semibold">{formatMoney(s.totalCents)}</span>,
            },
            {
              key: 'status',
              header: 'Estado',
              cell: (s) => {
                const record = settlementRecord(demo, s.teacherId, month)
                return (
                  <div className="grid justify-items-start gap-0.5">
                    <SettlementStatusBadge paid={Boolean(record)} empty={s.totalCents === 0} />
                    {record ? (
                      <span className="text-xs text-muted-foreground">
                        Pagada el {formatDate(record.paidOn)} · {formatMoney(record.amountCents)}
                        {record.createdByEmail ? ` · ${record.createdByEmail}` : ''}
                      </span>
                    ) : null}
                    {record && record.amountCents !== s.totalCents ? (
                      <span className="text-xs text-warning">
                        Se pagaron {formatMoney(record.amountCents)}; ahora son {formatMoney(s.totalCents)}
                      </span>
                    ) : null}
                  </div>
                )
              },
            },
            {
              key: 'actions',
              header: '',
              align: 'right',
              cell: (s) => {
                const record = settlementRecord(demo, s.teacherId, month)
                return record ? (
                  <Button size="sm" variant="ghost" onClick={() => setUndoing(record.id)}>
                    Deshacer
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={s.totalCents <= 0}
                    onClick={() => {
                      setPaidOn(today)
                      setSettling({
                        teacherId: s.teacherId,
                        name: s.name,
                        amountCents: s.totalCents,
                        sessions: s.sessions,
                        hours: s.hours,
                      })
                    }}
                  >
                    Marcar pagada
                  </Button>
                )
              },
            },
          ]}
        />
      </Card>
      <ConfirmDialog
        open={settling !== null}
        title="Marcar liquidación como pagada"
        description={
          settling
            ? `${settling.name} · ${monthLabel(month)} · ${formatMoney(settling.amountCents)} (${settling.sessions} clases, ${formatHours(settling.hours)} h).`
            : ''
        }
        confirmLabel="Marcar pagada"
        tone="primary"
        error={settleError}
        onClose={() => {
          setSettling(null)
          setSettleError('')
        }}
        onConfirm={() => {
          if (!settling) return
          const refused = settlementError(demo, { ...settling, month, paidOn }, today)
          if (refused) return setSettleError(refused.message)
          setSettleError('')
          demo.actions.markSettlementPaid(settling.teacherId, month, paidOn, {
            amountCents: settling.amountCents,
            sessions: settling.sessions,
            hours: settling.hours,
          })
          toast(`Liquidación de ${settling.name} marcada como pagada.`)
          setSettling(null)
        }}
      >
        <TextField
          label="Fecha de pago"
          className="mt-4"
          id="settlement-date"
          type="date"
          value={paidOn}
          onChange={(e) => {
            setPaidOn(e.target.value)
            setSettleError('')
          }}
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={undoing !== null}
        title="Deshacer la liquidación"
        description={
          undoingRecord
            ? `La liquidación de ${demo.teacherLabel(undoingRecord.teacherId)} (${formatMoney(undoingRecord.amountCents)}) volverá a estar pendiente de pago.`
            : ''
        }
        confirmLabel="Deshacer"
        onClose={() => setUndoing(null)}
        onConfirm={() => {
          if (!undoing) return
          demo.actions.undoSettlement(undoing)
          toast('Liquidación pendiente otra vez.')
          setUndoing(null)
        }}
      />
    </>
  )
}
