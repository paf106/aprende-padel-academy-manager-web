'use client'

import { Check, ChevronDown, Search } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useFieldControl } from '@/components/ds/field-context'
import { cn } from '@/lib/core/cn'
import { useAnchoredPopover } from '@/lib/ui/anchored-popover'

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
  const control = useFieldControl()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useAnchoredPopover(open, trigger, panel)
  const typed = useRef({ text: '', at: 0 })
  const baseId = useId()
  const listId = `${baseId}-list`
  const all: Option[] = useMemo(
    () => (allLabel ? [{ value: '', label: allLabel }, ...options] : [...options]),
    [options, allLabel],
  )
  const visible = all.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
  const current = all.find((o) => o.value === value)
  const active = Math.min(activeIndex, Math.max(visible.length - 1, 0))
  const optionId = (index: number) => `${baseId}-option-${index}`
  const activeId = open && visible.length > 0 ? optionId(active) : undefined

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  useEffect(() => {
    if (open && activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' })
  }, [open, activeId])

  const show = () => {
    setQuery('')
    setActiveIndex(
      Math.max(
        0,
        all.findIndex((o) => o.value === value),
      ),
    )
    setOpen(true)
  }
  const choose = (next: string) => {
    onChange(next)
    setOpen(false)
    setQuery('')
    trigger.current?.focus()
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key) && event.target === trigger.current) {
        event.preventDefault()
        show()
      }
      return
    }
    switch (event.key) {
      case 'Escape':
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        trigger.current?.focus()
        return
      case 'Tab':
        setOpen(false)
        return
      case 'ArrowDown':
        event.preventDefault()
        setActiveIndex((index) => Math.min(Math.min(index, visible.length - 1) + 1, visible.length - 1))
        return
      case 'ArrowUp':
        event.preventDefault()
        setActiveIndex((index) => Math.max(Math.min(index, visible.length - 1) - 1, 0))
        return
      case 'Home':
        event.preventDefault()
        setActiveIndex(0)
        return
      case 'End':
        event.preventDefault()
        setActiveIndex(Math.max(visible.length - 1, 0))
        return
      case 'Enter':
        event.preventDefault()
        if (visible[active]) choose(visible[active].value)
        return
      case ' ':
        if (!searchable) {
          event.preventDefault()
          if (visible[active]) choose(visible[active].value)
        }
        return
    }
    // Typing a letter on the closed list of options jumps to the option that starts with it.
    if (!searchable && event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      const now = event.timeStamp
      const text = (now - typed.current.at > 600 ? '' : typed.current.text) + event.key.toLowerCase()
      typed.current = { text, at: now }
      const match = visible.findIndex((o) => o.label.toLowerCase().startsWith(text))
      if (match >= 0) setActiveIndex(match)
    }
  }

  return (
    <div
      ref={root}
      className={cn('relative', className)}
      onBlur={(event) => {
        if (open && !event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false)
      }}
      onKeyDown={onKeyDown}
    >
      <button
        ref={trigger}
        id={control?.controlId}
        type="button"
        role="combobox"
        aria-invalid={control?.invalid || undefined}
        aria-describedby={control?.describedBy}
        aria-label={ariaLabel ? `${ariaLabel}: ${current?.label ?? placeholder}` : undefined}
        title={current?.label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={!searchable ? activeId : undefined}
        onClick={() => (open ? setOpen(false) : show())}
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
        <div
          ref={panel}
          popover="manual"
          className="fixed m-0 flex w-max max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-card border border-border bg-card p-1.5 text-foreground shadow-xl"
        >
          {searchable ? (
            <div className="relative mb-1">
              <Search
                size={14}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                autoFocus
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={activeId}
                aria-autocomplete="list"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActiveIndex(0)
                }}
                placeholder="Buscar…"
                aria-label="Buscar opción"
                className="h-9 w-full rounded-lg bg-muted/60 pl-8 pr-2 text-base sm:text-sm"
              />
            </div>
          ) : null}
          <ul id={listId} role="listbox" aria-label={ariaLabel} className="max-h-64 overflow-auto">
            {visible.map((option, index) => (
              <li
                key={option.value}
                id={optionId(index)}
                role="option"
                data-active={index === active || undefined}
                aria-selected={option.value === value}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActiveIndex(index)}
                onClick={() => choose(option.value)}
                className={cn(
                  'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm max-sm:py-3',
                  index === active && 'bg-muted',
                )}
              >
                <span className="min-w-0 truncate">
                  {option.label}
                  {option.hint ? (
                    <span className="ml-2 text-xs text-muted-foreground">{option.hint}</span>
                  ) : null}
                </span>
                {option.value === value ? (
                  <Check size={14} aria-hidden="true" className="shrink-0 text-brand-strong" />
                ) : null}
              </li>
            ))}
          </ul>
          {visible.length === 0 ? (
            <p role="status" className="px-3 py-2 text-sm text-muted-foreground">
              Sin resultados
            </p>
          ) : null}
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
              'h-8 max-sm:h-11 cursor-pointer rounded-full border px-3.5 text-[0.8125rem] font-medium transition-colors',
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
