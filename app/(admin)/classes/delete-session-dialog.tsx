'use client'

import { useState } from 'react'
import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { RadioChoice } from '@/components/ds/radio-choice'
import { useToast } from '@/components/ds/toast'
import { sessionsInScope } from '@/lib/classes/series'
import { notesWarning, useNoteCount } from '@/lib/db/use-note-count'
import { useAppData } from '@/lib/data/provider'
import { deleteDescription } from './copy'

/** Deletes a class, or it and the following ones of its weekly series, after saying what is lost (charges and notes). */
export function DeleteSessionDialog({
  sessionId,
  onClose,
  onDeleted,
}: {
  sessionId: string
  onClose: () => void
  onDeleted: () => void
}) {
  const toast = useToast()
  const { sessions, extraCharges, actions } = useAppData()
  const [scope, setScope] = useState<'one' | 'following'>('one')
  const session = sessions.find((s) => s.id === sessionId)
  const doomed = session
    ? sessionsInScope(sessions, session, scope).sort((a, b) => a.date.localeCompare(b.date))
    : []
  const notesToLose = useNoteCount(doomed.map((s) => s.id))

  return (
    <ConfirmDialog
      open
      title="Eliminar clase"
      description={`${deleteDescription(doomed, extraCharges)}${notesWarning(notesToLose)}`}
      confirmLabel={doomed.length > 1 ? 'Eliminar clases' : 'Eliminar'}
      onClose={onClose}
      onConfirm={() => {
        actions.deleteSession(sessionId, scope)
        onDeleted()
        toast(doomed.length > 1 ? `${doomed.length} clases eliminadas.` : 'Clase eliminada.')
      }}
    >
      {session?.seriesId ? (
        <RadioChoice
          legend="Qué clases eliminar"
          name="delete-scope"
          value={scope}
          onChange={setScope}
          options={[
            ['one', 'Solo esta clase'],
            ['following', 'Esta y las siguientes de la repetición'],
          ]}
        />
      ) : null}
    </ConfirmDialog>
  )
}
