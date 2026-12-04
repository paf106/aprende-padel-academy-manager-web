'use client'

import { MoreHorizontal } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { cn } from '@/lib/core/cn'

export type MenuAction = {
  label: string
  onSelect: () => void
  tone?: 'default' | 'danger'
  hidden?: boolean
}

const GAP = 4
const MARGIN = 8

type Move = 'next' | 'previous' | 'first' | 'last'
const KEYS: Record<string, Move> = { ArrowDown: 'next', ArrowUp: 'previous', Home: 'first', End: 'last' }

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
  const listeners = useRef<AbortController | null>(null)
  const visible = actions.filter((action) => !action.hidden)
  // An open menu that is removed from the page fires no toggle event: its listeners go with the component.
  useEffect(() => () => listeners.current?.abort(), [])
  if (visible.length === 0) return null

  // The menu has no size while it is hidden, so it is placed one frame later, before the browser paints it.
  const place = () => {
    const button = trigger.current?.getBoundingClientRect()
    const box = menu.current
    if (!button || !box) return
    const { width, height } = box.getBoundingClientRect()
    const below = button.bottom + GAP + height <= window.innerHeight - MARGIN
    const top = below ? button.bottom + GAP : Math.max(MARGIN, button.top - GAP - height)
    const left = Math.min(Math.max(MARGIN, button.right - width), window.innerWidth - width - MARGIN)
    box.style.top = `${top}px`
    box.style.left = `${left}px`
    box.style.visibility = ''
    // Only now can it take focus: while it was hidden the browser refused it.
    items()[0]?.focus()
    // A menu that follows the button when the page moves is worse than one that goes away.
    listeners.current?.abort()
    const controller = new AbortController()
    listeners.current = controller
    const dismiss = () => box.hidePopover()
    window.addEventListener('resize', dismiss, { signal: controller.signal })
    window.addEventListener('scroll', dismiss, { signal: controller.signal, capture: true })
  }

  const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
  const move = (to: Move) => {
    const list = items()
    const index = list.indexOf(document.activeElement as HTMLElement)
    const step = to === 'next' ? 1 : -1
    const target =
      to === 'first' ? 0 : to === 'last' ? list.length - 1 : (index + step + list.length) % list.length
    list[target]?.focus()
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
          if (event.newState !== 'open' || !menu.current) return
          menu.current.style.visibility = 'hidden'
          requestAnimationFrame(place)
        }}
        onToggle={(event) => {
          if (event.newState !== 'open') listeners.current?.abort()
        }}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          const to = KEYS[event.key]
          if (to) {
            event.preventDefault()
            move(to)
          } else if (event.key === 'Escape') {
            // The browser closes the menu; the dialog behind it must not also react to the key.
            event.stopPropagation()
          } else if (event.key === 'Tab') {
            menu.current?.hidePopover()
          }
        }}
        className="m-0 w-max min-w-48 max-w-[calc(100vw-1rem)] rounded-xl border border-border bg-card p-1.5 text-foreground shadow-xl"
      >
        {visible.map((action, index) => (
          <button
            key={index}
            tabIndex={-1}
            type="button"
            role="menuitem"
            onClick={() => {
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
