'use client'

import type { ReactNode } from 'react'
import { Card } from '@/components/ds/card'
import { DataTable } from '@/components/ds/data-table'
import { formatMoney } from '@/lib/core/money'
import type { groupProfitability } from '@/lib/data/billing'
import { useAppData } from '@/lib/data/provider'

/** Income, teacher pay and margin of each group in the month. */
export function ProfitabilityTab({
  profitability,
  clubBar,
}: {
  profitability: ReturnType<typeof groupProfitability>
  clubBar: ReactNode
}) {
  const demo = useAppData()
  return (
    <>
      {clubBar}
      <Card>
        <DataTable
          rows={profitability}
          rowKey={(p) => p.group.id}
          columns={[
            {
              key: 'group',
              header: 'Grupo',
              cell: (p) => <span className="font-medium">{p.group.name}</span>,
            },
            { key: 'club', header: 'Sede', cell: (p) => demo.clubLabel(p.group.clubId) },
            { key: 'income', header: 'Cobrado', align: 'right', cell: (p) => formatMoney(p.incomeCents) },
            { key: 'cost', header: 'Profesor', align: 'right', cell: (p) => formatMoney(p.costCents) },
            {
              key: 'margin',
              header: 'Margen',
              align: 'right',
              cell: (p) => (
                <span className={p.marginCents < 0 ? 'font-semibold text-danger' : 'font-semibold'}>
                  {formatMoney(p.marginCents)}
                </span>
              ),
            },
          ]}
        />
        <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
          Margen aproximado de los grupos: cobrado menos pago al profesor. El alquiler de pista no se incluye.
          El margen del Resumen también cuenta cursos y clases particulares, por eso no coincide con la suma
          de esta tabla.
        </p>
      </Card>
    </>
  )
}
