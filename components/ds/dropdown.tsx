'use client'

import { Check, ChevronDown, Search } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/core/cn'

export type Option = { value: string; label: string; hint?: string }

export function Dropdown({
  options,
  value,
  onChange,
  placeholder = 'Seleccionar',
  searchable,
  allLabel,
  className,
  'aria-label': ariaLabel,
}: {
  options: readonly Option[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  searchable?: boolean
  allLabel?: string
  className?: string
  'aria-label'?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const listId = useId()
  const all: Option[] = useMemo(
    () => (allLabel ? [{ value: '', label: allLabel }, ...options] : [...options]),
    [options, allLabel],
  )
  const visible = all.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
  const current = all.find((o) => o.value === value)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const choose = (next: string) => {
    onChange(next)
    setOpen(false)
    setQuery('')
    trigger.current?.focus()
  }

  return (
    <div
      ref={root}
      className={cn('relative', className)}
      onBlur={(event) => {
        if (open && !event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
          return
        }
        const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End']
        if (!keys.includes(event.key)) return
        event.preventDefault()
        if (!open) {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') setOpen(true)
          return
        }
        const items = [...(root.current?.querySelectorAll<HTMLElement>('[role="option"] button') ?? [])]
        if (items.length === 0) return
        const index = items.indexOf(document.activeElement as HTMLElement)
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : event.key === 'ArrowDown'
                ? Math.min(index + 1, items.length - 1)
                : Math.max(index - 1, 0)
        items[next]?.focus()
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={ariaLabel ? `${ariaLabel}: ${current?.label ?? placeholder}` : undefined}
        title={current?.label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-full max-sm:h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border border-input bg-card px-3 text-base sm:text-sm transition-colors hover:border-foreground/50"
      >
        <span className="grid min-w-0 flex-1 text-left">
          <span className={cn('col-start-1 row-start-1 truncate', !current && 'text-muted-foreground')}>
            {current?.label ?? placeholder}
          </span>
          {all.map((option) => (
            <span
              key={option.value}
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 h-0 overflow-hidden whitespace-nowrap"
            >
              {option.label}
            </span>
          ))}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={cn('shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>
      {open ? (
        <div className="absolute z-40 mt-2 w-full min-w-48 overflow-hidden rounded-card border border-border bg-card p-1.5 shadow-xl">
          {searchable ? (
            <div className="relative mb-1">
              <Search
                size={14}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar…"
                aria-label="Buscar opción"
                className="h-9 w-full rounded-lg bg-muted/60 pl-8 pr-2 text-base sm:text-sm"
              />
            </div>
          ) : null}
          <ul id={listId} role="listbox" className="max-h-64 overflow-auto">
            {visible.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted-foreground">Sin resultados</li>
            ) : null}
            {visible.map((option) => (
              <li key={option.value} role="option" aria-selected={option.value === value}>
                <button
                  type="button"
                  onClick={() => choose(option.value)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
                >
                  <span className="min-w-0 truncate">
                    {option.label}
                    {option.hint ? (
                      <span className="ml-2 text-xs text-muted-foreground">{option.hint}</span>
                    ) : null}
                  </span>
                  {option.value === value ? (
                    <Check size={14} aria-hidden="true" className="shrink-0 text-brand" />
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

export function FilterChips({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly Option[]
  value: string
  onChange: (value: string) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-8 max-sm:h-11 cursor-pointer rounded-full border px-3.5 text-[13px] font-medium transition-colors',
              active
                ? 'border-brand bg-brand-soft text-brand-strong'
                : 'border-border bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
