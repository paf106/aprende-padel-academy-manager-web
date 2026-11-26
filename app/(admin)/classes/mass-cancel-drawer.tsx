'use client'

import { useState } from 'react'
import { Button } from '@/components/ds/button'
import { Drawer } from '@/components/ds/drawer'
import { Dropdown } from '@/components/ds/dropdown'
import { Label } from '@/components/ds/input'
import { Notice } from '@/components/ds/notice'
import { useToast } from '@/components/ds/toast'
import { formatDate, plural } from '@/lib/core/format'
import { cancellationReasonLabels } from '@/lib/core/labels'
import { cancellationReasons, type CancellationReason } from '@/lib/core/types'
import { useAppData } from '@/lib/data/provider'
import type { Session } from '@/lib/data/types'

/** Cancels, in one go, every pending class of a club on a day. */
export function MassCancelDrawer({
  initial,
  sessions,
  onClose,
}: {
  initial: { date: string; clubId: string }
  sessions: readonly Session[]
  onClose: () => void
}) {
  const { activeClubs, actions } = useAppData()
  const toast = useToast()
  const [clubId, setClubId] = useState(initial.clubId)
  const [date, setDate] = useState(initial.date)
  const [reason, setReason] = useState<CancellationReason>('rain')

  const targets = sessions.filter((s) => s.clubId === clubId && s.date === date && s.status === 'pending')

  const cancel = () => {
    actions.cancelSessions(
      targets.map((target) => target.id),
      reason,
    )
    onClose()
    toast(
      targets.length
        ? `${plural(targets.length, 'clase cancelada', 'clases canceladas')}. Los descuentos y la liquidación se recalculan.`
        : 'No hay clases pendientes en esa sede y día.',
    )
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title="Cancelar un día"
      description="Cancela de una vez todas las clases pendientes de una sede en un día."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Volver
          </Button>
          <Button variant="danger" onClick={cancel} disabled={targets.length === 0}>
            {targets.length === 1 ? 'Cancelar 1 clase' : `Cancelar ${targets.length} clases`}
          </Button>
        </>
      }
    >
      <div className="grid gap-5">
        <div>
          <Label>Sede</Label>
          <Dropdown
            aria-label="Sede"
            value={clubId}
            onChange={setClubId}
            options={activeClubs.map((c) => ({ value: c.id, label: c.name }))}
          />
        </div>
        <div>
          <Label htmlFor="mass-date">Día</Label>
          <input
            id="mass-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 w-full rounded-xl border border-input bg-card px-3 text-base sm:text-sm"
          />
        </div>
        <div>
          <Label>Motivo</Label>
          <Dropdown
            aria-label="Motivo"
            value={reason}
            onChange={(v) => setReason(v as CancellationReason)}
            options={cancellationReasons
              .filter((r) => r !== 'no_show')
              .map((r) => ({ value: r, label: cancellationReasonLabels[r] }))}
          />
        </div>
        <Notice live className="font-medium">
          {targets.length === 0
            ? 'No hay clases pendientes en esa sede y día.'
            : `Se cancelarán ${targets.length} ${targets.length === 1 ? 'clase pendiente' : 'clases pendientes'} de ${activeClubs.find((c) => c.id === clubId)?.name ?? 'la sede'} el ${formatDate(date)}.`}
        </Notice>
        <Notice>
          Según el motivo, los alumnos reciben un descuento en su cuota. Las clases canceladas no se pagan al
          profesor.
        </Notice>
      </div>
    </Drawer>
  )
}
