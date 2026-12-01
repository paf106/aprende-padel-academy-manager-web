'use client'

import { MoreHorizontal } from 'lucide-react'
import { useId, useRef } from 'react'
import { cn } from '@/lib/core/cn'

export type MenuAction = {
  label: string
  onSelect: () => void
  tone?: 'default' | 'danger'
  hidden?: boolean
}

const GAP = 4
const MARGIN = 8

/**
 * A "more actions" button with its menu. The menu is a native popover: it is drawn in the top layer (so no table,
 * card or modal clips it and it also works inside a <dialog>), closes with Escape or a click outside, and gives the
 * focus back to the button. Only the position is computed here, so the menu opens under the button, or above it when
 * there is no room, and never leaves the screen.
 */
export function ActionsMenu({
  actions,
  label,
  size = 'md',
}: {
  actions: readonly MenuAction[]
  label: string
  size?: 'sm' | 'md'
}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const visible = actions.filter((action) => !action.hidden)
  if (visible.length === 0) return null

  const place = () => {
    const button = trigger.current?.getBoundingClientRect()
    const box = menu.current
    if (!button || !box) return
    const { width, height } = box.getBoundingClientRect()
    const below = button.bottom + GAP + height <= window.innerHeight - MARGIN
    box.style.top = `${below ? button.bottom + GAP : Math.max(MARGIN, button.top - GAP - height)}px`
    box.style.left = `${Math.min(Math.max(MARGIN, button.right - width), window.innerWidth - width - MARGIN)}px`
    // A menu that follows the button when the page moves is worse than one that goes away.
    const dismiss = () => box.hidePopover()
    window.addEventListener('resize', dismiss, { once: true })
    window.addEventListener('scroll', dismiss, { once: true, capture: true })
    box.addEventListener(
      'toggle',
      () => {
        window.removeEventListener('resize', dismiss)
        window.removeEventListener('scroll', dismiss, true)
      },
      { once: true },
    )
  }

  const move = (delta: number) => {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    const index = items.indexOf(document.activeElement as HTMLElement)
    items[(index + delta + items.length) % items.length]?.focus()
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        popoverTarget={id}
        onClick={(event) => event.stopPropagation()}
        className={cn(
          'grid cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground max-sm:size-11',
          size === 'sm' ? 'size-8' : 'size-9',
        )}
      >
        <MoreHorizontal size={size === 'sm' ? 16 : 18} aria-hidden="true" />
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        onBeforeToggle={(event) => {
          if (event.newState === 'open') place()
        }}
        onToggle={(event) => {
          if (event.newState === 'open')
            menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            move(1)
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            move(-1)
          }
        }}
        className="m-0 w-max min-w-48 max-w-[calc(100vw-1rem)] rounded-xl border border-border bg-card p-1.5 text-foreground shadow-xl"
      >
        {visible.map((action) => (
          <button
            key={action.label}
            type="button"
            role="menuitem"
            onClick={(event) => {
              event.stopPropagation()
              menu.current?.hidePopover()
              action.onSelect()
            }}
            className={cn(
              'flex min-h-9 w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted max-sm:min-h-11',
              action.tone === 'danger' && 'text-danger',
            )}
          >
            {action.label}
          </button>
        ))}
      </div>
    </>
  )
}
