'use client'

import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/core/cn'
import { useRestoreFocus } from '@/lib/ui/focus'

/**
 * Centered modal for details and forms (it keeps the name Drawer, and its API, from when it was a side panel). It is a
 * native <dialog>: Escape, focus and the backdrop come with it. On phones it fills the screen.
 */
export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  headerActions,
  size = 'md',
  guard = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  /** Extra controls next to the close button, such as a "more actions" menu. */
  headerActions?: ReactNode
  /** `md` for forms, `lg` for a detail with two columns. */
  size?: 'md' | 'lg'
  /** With unsaved changes: Escape does not close the modal by itself, it asks `onClose` (which can confirm). */
  guard?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  useRestoreFocus(ref, open)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      // With a mouse the first field of a form (or the one marked data-autofocus) is ready to type in. On a phone
      // that would raise the keyboard over the form, so there the dialog keeps its own focus.
      if (matchMedia('(pointer: fine)').matches) {
        const target =
          dialog.querySelector<HTMLElement>('[data-autofocus]') ??
          dialog.querySelector<HTMLElement>(
            'form input:not([type="hidden"], [type="file"], [tabindex="-1"], [disabled]), form textarea',
          )
        target?.focus()
      }
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onKeyDown={(event) => {
        // Cancelling `cancel` works once; the second Escape closes the dialog anyway. Stopping the key itself works every time.
        if (!guard || event.key !== 'Escape') return
        event.preventDefault()
        onClose()
      }}
      onCancel={(event) => {
        if (!guard) return
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        // The dialog closed by itself (Escape with focus nowhere, say) while the parent still shows it: with unsaved
        // changes it is opened again and the parent asks, instead of asking over a form that is gone. A close the
        // parent asked for (open is already false) is not reported twice.
        if (!open) return
        if (guard) ref.current?.showModal()
        onClose()
      }}
      tabIndex={-1}
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      className={cn(
        'm-auto max-h-[90dvh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-card border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/40 open:flex',
        'max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0',
        size === 'lg' ? 'sm:max-w-4xl' : 'sm:max-w-xl',
      )}
    >
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4 sm:px-6 sm:py-5">
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          {description ? (
            <p id={descriptionId} className="mt-0.5 text-sm text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {headerActions}
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="grid size-9 max-sm:size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      <div data-toast-host aria-live="polite" />
      {footer ? (
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-4 max-sm:[&>button]:flex-1">
          {footer}
        </footer>
      ) : null}
    </dialog>
  )
}
