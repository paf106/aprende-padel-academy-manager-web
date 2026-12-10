'use client'

import { useId, type CSSProperties } from 'react'
import { cn } from '@/lib/core/cn'

/**
 * For a row of buttons where one is chosen (not a tab list): the props for the row and a style for each button, so the
 * pill slides to the chosen one like in Tabs. `tone` is the pill colour (see globals.css).
 */
export function useSlidingPill(tone: 'brand' | 'muted' = 'brand') {
  const anchor = `--pill-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return {
    listProps: { 'data-pill-list': tone, style: { '--tab-anchor': anchor } as CSSProperties },
    itemStyle: (active: boolean) => (active ? ({ anchorName: anchor } as CSSProperties) : undefined),
  }
}

export type TabOption = { value: string; label: string }

/** Props for the element that shows the content of the selected tab (give it the same panelId as the Tabs). */
export const tabPanelProps = (panelId: string, value: string) =>
  ({
    role: 'tabpanel',
    id: panelId,
    'aria-labelledby': `${panelId}-tab-${value}`,
    tabIndex: 0,
  }) as const

export function Tabs({
  tabs,
  value,
  onChange,
  label,
  panelId,
}: {
  tabs: readonly TabOption[]
  value: string
  onChange: (value: string) => void
  label: string
  /** Links each tab to the panel that shows its content (see tabPanelProps). */
  panelId?: string
}) {
  // A name of its own, so two tab lists on one page do not anchor to each other's tabs.
  const anchor = `--tab-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <div
      role="tablist"
      style={{ '--tab-anchor': anchor } as CSSProperties}
      aria-label={label}
      className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-card p-0.5"
    >
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          id={panelId ? `${panelId}-tab-${tab.value}` : undefined}
          aria-controls={panelId && tab.value === value ? panelId : undefined}
          aria-selected={tab.value === value}
          tabIndex={tab.value === value ? 0 : -1}
          style={tab.value === value ? ({ anchorName: anchor } as CSSProperties) : undefined}
          onClick={() => onChange(tab.value)}
          onKeyDown={(event) => {
            const index = tabs.findIndex((t) => t.value === value)
            const target =
              event.key === 'ArrowRight'
                ? (index + 1) % tabs.length
                : event.key === 'ArrowLeft'
                  ? (index - 1 + tabs.length) % tabs.length
                  : event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? tabs.length - 1
                      : -1
            if (target < 0) return
            event.preventDefault()
            const next = tabs[target]
            onChange(next.value)
            const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')
            buttons?.[tabs.indexOf(next)]?.focus()
          }}
          className={cn(
            'h-8 max-sm:h-11 shrink-0 cursor-pointer rounded-full px-4 text-[0.8125rem] font-medium transition-colors',
            tab.value === value
              ? 'text-brand-foreground delay-150 duration-100 motion-reduce:delay-0'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
