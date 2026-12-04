'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

type Tone = 'success' | 'error'
export type ToastAction = { label: string; onClick: () => void }
type Toast = { message: string; tone: Tone; action?: ToastAction } | null
const ToastContext = createContext<{
  showToast: (message: string, tone?: Tone, action?: ToastAction) => void
} | null>(null)

/**
 * A modal dialog makes everything outside it inert, so a toast that lives in the page would be hidden behind it and
 * unreachable. While a dialog is open the toast is rendered inside the innermost one instead.
 */
const openDialog = (): HTMLElement | null => {
  const open = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
  const dialog = open.length > 0 ? open[open.length - 1] : null
  // A dialog keeps an empty live region mounted (data-toast-host): a message put in it is read out, one in a region
  // created at the same time often is not.
  return dialog?.querySelector<HTMLElement>('[data-toast-host]') ?? dialog
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast>(null)
  const [paused, setPaused] = useState(false)
  const [host, setHost] = useState<HTMLElement | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setToast(null)
    setPaused(false)
  }, [])
  const showToast = useCallback((message: string, tone: Tone = 'success', action?: ToastAction) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setHost(openDialog())
    setToast({ message, tone, action })
    setPaused(false)
  }, [])
  useEffect(() => {
    if (!toast || paused || toast.tone === 'error') return
    timer.current = setTimeout(dismiss, toast.action ? 12000 : 8000)
    return () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
    }
  }, [toast, paused, dismiss])
  // Callers often show a toast and close their dialog in the same update. A dialog that is removed from the page fires
  // no `close` event, so once the update is on screen the place of the toast is chosen again: if its dialog is gone
  // it goes to the next open one, or back to the page.
  useLayoutEffect(() => {
    if (!toast) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the DOM that decides it only exists after the commit
    setHost((current) => (current?.isConnected ? current : openDialog()))
  }, [toast])
  useEffect(() => {
    if (!toast) return
    // When the dialog that holds the toast closes, the toast moves to the next open dialog or back to the page.
    const onClose = () => setHost(openDialog())
    document.addEventListener('close', onClose, true)
    return () => document.removeEventListener('close', onClose, true)
  }, [toast])
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )
  const value = useMemo(() => ({ showToast }), [showToast])
  const region = (
    <div
      aria-live={host?.hasAttribute('data-toast-host') ? undefined : 'polite'}
      className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex justify-center px-4 md:bottom-6"
    >
      {toast ? (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          aria-atomic="true"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false)
          }}
          className={`pointer-events-auto flex max-w-lg items-start gap-4 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${toast.tone === 'error' ? 'border-danger bg-card text-danger' : 'border-success bg-card text-success'}`}
        >
          <span className="min-w-0 flex-1">{toast.message}</span>
          {toast.action ? (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick()
                dismiss()
              }}
              className="h-8 max-sm:h-11 shrink-0 cursor-pointer rounded-full px-3 font-semibold underline underline-offset-2 hover:bg-muted"
            >
              {toast.action.label}
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Cerrar aviso"
            onClick={dismiss}
            className="grid size-8 max-sm:size-11 shrink-0 place-items-center rounded-full hover:bg-muted"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  )
  return (
    <ToastContext.Provider value={value}>
      {children}
      {host ? createPortal(region, host) : region}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used within ToastProvider')
  return context.showToast
}
