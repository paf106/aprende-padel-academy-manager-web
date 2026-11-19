'use client'

import { cn } from '@/lib/core/cn'

export type TabOption = { value: string; label: string }

export function Tabs({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: readonly TabOption[]
  value: string
  onChange: (value: string) => void
  label: string
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-card p-0.5"
    >
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={tab.value === value}
          tabIndex={tab.value === value ? 0 : -1}
          onClick={() => onChange(tab.value)}
          onKeyDown={(event) => {
            const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
            if (!step) return
            event.preventDefault()
            const index = tabs.findIndex((t) => t.value === value)
            const next = tabs[(index + step + tabs.length) % tabs.length]
            onChange(next.value)
            const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')
            buttons?.[tabs.indexOf(next)]?.focus()
          }}
          className={cn(
            'h-8 max-sm:h-11 shrink-0 cursor-pointer rounded-full px-4 text-[13px] font-medium transition-colors',
            tab.value === value
              ? 'bg-brand text-brand-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
