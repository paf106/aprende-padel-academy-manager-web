'use client'

import { SelectField } from '@/components/ds/field'
import { cancellationExplanation } from '@/lib/payments/cancellation-policy'
import { useState } from 'react'
import { Button } from '@/components/ds/button'
import { Drawer } from '@/components/ds/drawer'
import { cancellationReasonLabels } from '@/lib/core/labels'
import { cancellationReasons, type CancellationReason } from '@/lib/core/types'
import { useAppData } from '@/lib/data/provider'
import { Notice } from '@/components/ds/notice'

/** Asks why a class is cancelled: the reason decides whether students get a credit on their fee. */
export function CancelSessionDrawer({
  studentIds,
  onConfirm,
  onClose,
}: {
  studentIds: readonly string[]
  onConfirm: (reason: CancellationReason, creditedStudentIds?: string[]) => void
  onClose: () => void
}) {
  const { billing, studentLabel } = useAppData()
  const [reason, setReason] = useState<CancellationReason>('rain')
  const [attendee, setAttendee] = useState('')
  const single = reason === 'single_attendee'

  return (
    <Drawer
      open
      onClose={onClose}
      title="Cancelar la clase"
      description="El motivo decide si la clase se cobra a los alumnos y si se paga al profesor."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Volver
          </Button>
          <Button
            variant="danger"
            disabled={single && !attendee}
            onClick={() => onConfirm(reason, single ? [attendee] : undefined)}
          >
            Cancelar clase
          </Button>
        </>
      }
    >
      <div className="grid gap-5">
        <SelectField
          label="Motivo"
          value={reason}
          onChange={(v) => setReason(v as CancellationReason)}
          options={cancellationReasons.map((r) => ({ value: r, label: cancellationReasonLabels[r] }))}
        />
        {single ? (
          <SelectField
            label="Alumno que quería asistir"
            hint="Solo a este alumno se le descuenta la clase."
            placeholder="Elige al alumno"
            value={attendee}
            onChange={setAttendee}
            options={studentIds.map((id) => ({ value: id, label: studentLabel(id) }))}
          />
        ) : null}
        <Notice>{cancellationExplanation(reason, billing.creditReasons)}</Notice>
      </div>
    </Drawer>
  )
}
