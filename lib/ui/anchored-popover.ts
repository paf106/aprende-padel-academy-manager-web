'use client'

import { useLayoutEffect, type RefObject } from 'react'

const GAP = 8
const MARGIN = 8

/** Puts `box` under `trigger`, as wide as it, or above it when there is no room below. */
function place(trigger: HTMLElement, box: HTMLElement) {
  const rect = trigger.getBoundingClientRect()
  const height = box.getBoundingClientRect().height
  const below = rect.bottom + GAP + height <= window.innerHeight - MARGIN
  const room = below ? window.innerHeight - rect.bottom - GAP - MARGIN : rect.top - GAP - MARGIN
  box.style.minWidth = `${Math.max(rect.width, 192)}px`
  box.style.maxHeight = `${Math.max(room, 160)}px`
  box.style.left = `${Math.min(Math.max(MARGIN, rect.left), window.innerWidth - box.offsetWidth - MARGIN)}px`
  box.style.top = `${below ? rect.bottom + GAP : Math.max(MARGIN, rect.top - GAP - height)}px`
}

/**
 * Shows `panel` (an element with `popover="manual"`) in the top layer under `anchor`. In the top layer nothing clips
 * it: not a scrolling dialog body, not a card. It follows the anchor while the page or a parent scrolls, and goes
 * away with the component.
 */
export function useAnchoredPopover(
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLElement | null>,
) {
  // Before the first paint: the panel is hidden until it is shown, so it never flashes in the wrong place.
  useLayoutEffect(() => {
    const box = panel.current
    const trigger = anchor.current
    if (!open || !box || !trigger) return
    box.showPopover()
    // A search box inside takes the keyboard at once.
    box.querySelector<HTMLElement>('input')?.focus()
    const follow = () => place(trigger, box)
    follow()
    const controller = new AbortController()
    const options = { signal: controller.signal, capture: true }
    window.addEventListener('scroll', follow, options)
    window.addEventListener('resize', follow, options)
    return () => {
      controller.abort()
      if (box.matches(':popover-open')) box.hidePopover()
    }
  }, [open, anchor, panel])
}
