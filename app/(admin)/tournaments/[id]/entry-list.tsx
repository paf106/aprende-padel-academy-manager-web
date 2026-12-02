'use client'

import { Phone } from 'lucide-react'
import { ActionsMenu, type MenuAction } from '@/components/ds/actions-menu'
import { Badge } from '@/components/ds/badge'
import { Card } from '@/components/ds/card'
import type { EntryRecord } from '@/lib/tournaments/types'

/** The sign-ups of a tournament in order of arrival, with the menu of each one. */
export function EntryList({
  title,
  entries,
  empty,
  seeking,
  namesOf,
  actionsOf,
}: {
  title: string
  entries: readonly EntryRecord[]
  empty: string
  seeking: (entry: EntryRecord) => boolean
  namesOf: (entry: EntryRecord) => string
  actionsOf: (entry: EntryRecord) => MenuAction[]
}) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 className="text-sm font-semibold">
          {title}{' '}
          <span className="font-normal text-muted-foreground">
            ({entries.reduce((s, e) => s + e.players.length, 0)})
          </span>
        </h2>
      </div>
      {entries.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y divide-border">
          {entries.map((entry, index) => (
            <li key={entry.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <div className="grid min-w-0 gap-1">
                  {entry.players.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-medium">{p.name}</span>
                      {p.guest ? <Badge tone="neutral">De fuera</Badge> : null}
                      {p.phone ? (
                        <a
                          href={`tel:${p.phone.replace(/\s/g, '')}`}
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-brand"
                        >
                          <Phone size={12} aria-hidden="true" />
                          {p.phone}
                        </a>
                      ) : null}
                    </div>
                  ))}
                  {seeking(entry) ? <Badge tone="warning">Busca pareja</Badge> : null}
                </div>
              </div>
              <ActionsMenu size="sm" label={`Acciones de ${namesOf(entry)}`} actions={actionsOf(entry)} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
