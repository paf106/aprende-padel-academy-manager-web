'use client'

import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { notesWarning, useNoteCount } from '@/lib/db/use-note-count'

/** Deletes an entity when it has no history; otherwise explains why and offers to deactivate it instead. */
export function DeleteDialog({
  open,
  name,
  person = false,
  sessionIds = [],
  blockers,
  onDelete,
  onDeactivate,
  onClose,
}: {
  open: boolean
  name: string
  /** People are addressed with "a": "Eliminar a Ana". Other entities are not. */
  person?: boolean
  /** Classes that deleting removes: when some have a note, the dialog says so. */
  sessionIds?: readonly string[]
  blockers: readonly string[]
  onDelete: () => void
  onDeactivate: () => void
  onClose: () => void
}) {
  const lostNotes = useNoteCount(sessionIds)
  if (blockers.length > 0) {
    return (
      <ConfirmDialog
        open={open}
        title={`No se puede eliminar ${person ? 'a ' : ''}${name}`}
        description="Tiene historial y, si se elimina, se perdería. Se puede dar de baja: dejará de aparecer como activo pero conservará su historial."
        confirmLabel="Dar de baja"
        tone="primary"
        onConfirm={onDeactivate}
        onClose={onClose}
      >
        <ul className="mt-3 list-disc pl-5 text-sm text-muted-foreground">
          {blockers.map((blocker) => (
            <li key={blocker}>{blocker}</li>
          ))}
        </ul>
      </ConfirmDialog>
    )
  }
  return (
    <ConfirmDialog
      open={open}
      title={`Eliminar ${person ? 'a ' : ''}${name}`}
      description={`Esta acción no se puede deshacer.${sessionIds.length > 0 ? ` Se eliminarán también sus ${sessionIds.length} clases pendientes.` : ''}${notesWarning(lostNotes)}`}
      confirmLabel="Eliminar"
      onConfirm={onDelete}
      onClose={onClose}
    />
  )
}
