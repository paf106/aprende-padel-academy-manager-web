'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Notice } from '@/components/ds/notice'
import { Button } from '@/components/ds/button'
import { useRestoreFocus } from '@/lib/ui/focus'

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  tone = 'danger',
  onConfirm,
  error,
  confirmDisabled,
  onClose,
  children,
}: {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  tone?: 'danger' | 'primary'
  onConfirm: () => void
  /** Why the action was refused: shown here, in the dialog, where the person is looking. */
  error?: string
  confirmDisabled?: boolean
  onClose: () => void
  children?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  useRestoreFocus(ref, open)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={() => open && onClose()}
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-card border border-border bg-card p-6 text-foreground shadow-2xl backdrop:bg-black/40"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      <p id={descriptionId} className="mt-2 text-sm text-muted-foreground">
        {description}
      </p>
      {children}
      <div data-toast-host aria-live="polite" />
      {error ? (
        <Notice tone="error" className="mt-4">
          {error}
        </Notice>
      ) : null}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Volver
        </Button>
        <Button variant={tone} onClick={onConfirm} disabled={confirmDisabled}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
