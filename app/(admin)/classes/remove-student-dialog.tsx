'use client'

import { useState } from 'react'
import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { RadioChoice } from '@/components/ds/radio-choice'
import { useToast } from '@/components/ds/toast'
import { followingScope } from '@/lib/data/mutations'
import { useAppData } from '@/lib/data/provider'
import { dropInPrice } from '@/lib/payments/extras'
import { removeText } from './copy'

/** Takes a student out of a class, or out of this one and the following ones, after saying what that costs or saves. */
export function RemoveStudentDialog({
  sessionId,
  studentId,
  onClose,
}: {
  sessionId: string
  studentId: string
  onClose: () => void
}) {
  const toast = useToast()
  const { sessions, groups, studentLabel, extras, actions } = useAppData()
  const [scope, setScope] = useState<'one' | 'following'>('one')
  const session = sessions.find((s) => s.id === sessionId)
  const following = session ? followingScope(groups, session, studentId) : null
  const description = removeText(session, studentId, scope, following, {
    label: studentLabel,
    dropInCents: session ? dropInPrice(extras, session.duration) : 0,
  })

  return (
    <ConfirmDialog
      open
      title="Quitar alumno de la clase"
      description={description}
      confirmLabel="Quitar"
      onClose={onClose}
      onConfirm={() => {
        actions.removeStudentFromSession(sessionId, studentId, scope)
        toast(
          `${studentLabel(studentId)} ya no está en ${scope === 'following' ? 'estas clases' : 'esta clase'}.`,
        )
        onClose()
      }}
    >
      {following ? (
        <RadioChoice
          legend="De qué clases quitarlo"
          name="remove-scope"
          value={scope}
          onChange={setScope}
          options={[
            ['one', 'Solo de esta clase'],
            [
              'following',
              following === 'group'
                ? 'De esta y las siguientes (sale del grupo desde esta fecha)'
                : 'De esta y las siguientes de la repetición',
            ],
          ]}
        />
      ) : null}
    </ConfirmDialog>
  )
}
