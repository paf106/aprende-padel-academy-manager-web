import { useEffect, type RefObject } from 'react'

const openers = new WeakMap<HTMLDialogElement, () => void>()

/**
 * Remembers the element that had focus before a dialog opened and gives the focus back when the dialog closes or is
 * removed. If React replaced that element in the meantime (a toolbar button that re-renders), it falls back to the
 * button or link with the same name. Call it before the effect that runs `showModal()`.
 */
export function useRestoreFocus(ref: RefObject<HTMLDialogElement | null>, open: boolean) {
  useEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    if (!openers.has(dialog)) {
      const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
      if (opener && opener !== document.body) {
        const name = opener.getAttribute('aria-label') ?? opener.textContent?.trim() ?? ''
        openers.set(dialog, () => {
          if (opener.isConnected) {
            opener.focus()
            return
          }
          if (!name) return
          for (const candidate of document.querySelectorAll<HTMLElement>('button, a[href]')) {
            if (
              !candidate.closest('dialog:not([open])') &&
              (candidate.getAttribute('aria-label') ?? candidate.textContent?.trim()) === name
            ) {
              candidate.focus()
              return
            }
          }
        })
      }
    }
    return () => {
      setTimeout(() => {
        if (dialog.isConnected && dialog.open) return
        openers.get(dialog)?.()
        openers.delete(dialog)
      }, 0)
    }
  }, [ref, open])
}
