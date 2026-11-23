import { useEffect, type RefObject } from 'react'

const openers = new WeakMap<HTMLDialogElement, () => void>()

type Remembered = { element: HTMLElement; name: string }

/**
 * The last control that had focus outside any dialog. A dialog that is loaded on demand mounts a moment after the
 * click, and by then React may have replaced the button that was clicked: this is what it remembers.
 */
let lastOutside: Remembered | null = null
const nameOf = (element: HTMLElement) =>
  element.getAttribute('aria-label') ?? element.textContent?.trim() ?? ''
if (typeof document !== 'undefined') {
  document.addEventListener(
    'focusin',
    (event) => {
      const target = event.target
      if (!(target instanceof HTMLElement) || target === document.body || target.closest('dialog')) return
      lastOutside = { element: target, name: nameOf(target) }
    },
    true,
  )
}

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
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
      const remembered: Remembered | null =
        active && active !== document.body ? { element: active, name: nameOf(active) } : lastOutside
      if (remembered) {
        const { element: opener, name } = remembered
        openers.set(dialog, () => {
          if (opener.isConnected) {
            opener.focus()
            return
          }
          if (!name) return
          for (const candidate of document.querySelectorAll<HTMLElement>('button, a[href]')) {
            if (!candidate.closest('dialog:not([open])') && nameOf(candidate) === name) {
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
