'use client'

import { MoreHorizontal } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/lib/core/cn'

export type MenuAction = {
  label: string
  onSelect: () => void
  tone?: 'default' | 'danger'
}

/**
 * A "more actions" button with a menu. Unlike RowActionsMenu it is not rendered in a portal: inside a modal <dialog>
 * everything outside the dialog is inert, so the menu has to live in it.
 */
export function MenuButton({ actions, label }: { actions: readonly MenuAction[]; label: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const items = root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]')
    items?.[0]?.focus()
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const move = (direction: 1 | -1) => {
    const items = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const index = items.indexOf(document.activeElement as HTMLElement)
    items[(index + direction + items.length) % items.length]?.focus()
  }

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
        } else if (open && event.key === 'ArrowDown') {
          event.preventDefault()
          move(1)
        } else if (open && event.key === 'ArrowUp') {
          event.preventDefault()
          move(-1)
        } else if (open && event.key === 'Tab') {
          setOpen(false)
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="grid size-9 max-sm:size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          className="absolute right-0 top-full z-10 mt-1 w-80 max-w-[calc(100vw-3rem)] rounded-card border border-border bg-card p-1.5 shadow-xl"
        >
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                action.onSelect()
              }}
              className={cn(
                'flex min-h-10 w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted',
                action.tone === 'danger' && 'text-danger',
              )}
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
