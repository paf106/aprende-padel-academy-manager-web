'use client'

import { Check, ChevronDown, Search, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Field } from '@/components/ds/field'
import { cn } from '@/lib/core/cn'
import { useAnchoredPopover } from '@/lib/ui/anchored-popover'

export type ComboOption = {
  value: string
  label: string
  hint?: string
  section?: string
  disabled?: boolean
}

export function MultiComboboxField({
  label,
  error,
  options,
  value,
  onChange,
  max,
  placeholder = 'Añadir…',
  className,
}: {
  label: string
  error?: string
  options: readonly ComboOption[]
  value: readonly string[]
  onChange: (value: string[]) => void
  max?: number
  placeholder?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useAnchoredPopover(open, trigger, panel)
  const baseId = useId()
  const controlId = `${baseId}-control`
  const messageId = `${baseId}-message`
  const listId = `${baseId}-list`
  const full = max !== undefined && value.length >= max
  const q = query.trim().toLowerCase()
  const visible = options.filter((o) => !q || o.label.toLowerCase().includes(q))
  const sections = [...new Set(visible.map((o) => o.section ?? ''))]
  const ordered = sections.flatMap((section) => visible.filter((o) => (o.section ?? '') === section))
  const active = Math.min(activeIndex, Math.max(ordered.length - 1, 0))
  const optionId = (index: number) => `${baseId}-option-${index}`
  const activeId = open && ordered.length > 0 ? optionId(active) : undefined
  const selected = value
    .map((v) => options.find((o) => o.value === v))
    .filter((o): o is ComboOption => Boolean(o))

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

  const toggle = (option: ComboOption) => {
    if (value.includes(option.value)) onChange(value.filter((v) => v !== option.value))
    else if (!full && !option.disabled) onChange([...value, option.value])
  }

  return (
    <Field
      label={max !== undefined ? `${label} (${value.length}/${max})` : label}
      error={error}
      htmlFor={controlId}
      messageId={messageId}
      className={className}
    >
      <div
        ref={root}
        className="relative"
        onKeyDown={(event) => {
          if (!open) return
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            setOpen(false)
            trigger.current?.focus()
          } else if (event.key === 'Tab') {
            setOpen(false)
          } else if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActiveIndex((index) => Math.min(Math.min(index, ordered.length - 1) + 1, ordered.length - 1))
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActiveIndex((index) => Math.max(Math.min(index, ordered.length - 1) - 1, 0))
          } else if (event.key === 'Home' && event.ctrlKey) {
            event.preventDefault()
            setActiveIndex(0)
          } else if (event.key === 'End' && event.ctrlKey) {
            event.preventDefault()
            setActiveIndex(Math.max(ordered.length - 1, 0))
          } else if (event.key === 'Enter') {
            event.preventDefault()
            if (ordered[active]) toggle(ordered[active])
          }
        }}
      >
        {selected.length > 0 ? (
          <ul className="mb-2 flex flex-wrap gap-1.5">
            {selected.map((option) => (
              <li
                key={option.value}
                className="flex items-center gap-1 rounded-full bg-brand-soft py-1 pl-3 pr-1 text-xs font-medium text-brand-strong"
              >
                {option.label}
                <button
                  type="button"
                  aria-label={`Quitar ${option.label}`}
                  onClick={() => onChange(value.filter((v) => v !== option.value))}
                  className="relative grid size-5 cursor-pointer place-items-center rounded-full hover:bg-brand/20 before:absolute before:-inset-2 before:content-['']"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <button
          ref={trigger}
          id={controlId}
          type="button"
          role="combobox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          // Not `disabled`: after the last place is chosen and Escape is pressed the focus must have somewhere to land.
          aria-disabled={full && !open ? true : undefined}
          onClick={() => {
            if (full && !open) return
            setActiveIndex(0)
            setOpen((v) => !v)
          }}
          className="flex h-10 w-full max-sm:h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border border-input bg-card px-3 text-base sm:text-sm text-muted-foreground hover:border-foreground/50 aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        >
          {full ? 'Aforo completo' : placeholder}
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={cn('transition-transform', open && 'rotate-180')}
          />
        </button>
        {open ? (
          <div
            ref={panel}
            popover="manual"
            className="fixed m-0 w-max [&:popover-open]:flex max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-card border border-border bg-card p-1.5 text-foreground shadow-xl"
          >
            <div className="relative mb-1">
              <Search
                size={14}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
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
                aria-label="Buscar"
                className="h-9 w-full rounded-lg bg-muted/60 pl-8 pr-2 text-base sm:text-sm"
              />
            </div>
            <ul
              id={listId}
              role="listbox"
              aria-multiselectable="true"
              aria-label={label}
              className="max-h-60 overflow-auto"
            >
              {sections.map((section) => (
                <li key={section || 'all'} role="presentation">
                  {section ? (
                    <p
                      aria-hidden="true"
                      className="px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground"
                    >
                      {section}
                    </p>
                  ) : null}
                  <ul role="group" aria-label={section || undefined}>
                    {ordered
                      .map((option, index) => ({ option, index }))
                      .filter(({ option }) => (option.section ?? '') === section)
                      .map(({ option, index }) => {
                        const isSelected = value.includes(option.value)
                        const blocked = !isSelected && (full || option.disabled)
                        return (
                          <li
                            key={option.value}
                            id={optionId(index)}
                            role="option"
                            data-active={index === active || undefined}
                            aria-selected={isSelected}
                            aria-disabled={blocked || undefined}
                            onMouseDown={(event) => event.preventDefault()}
                            onMouseMove={() => setActiveIndex(index)}
                            onClick={() => toggle(option)}
                            className={cn(
                              'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm max-sm:py-3',
                              index === active && 'bg-muted',
                              blocked && 'cursor-not-allowed opacity-50',
                            )}
                          >
                            <span className="min-w-0 truncate">
                              {option.label}
                              {option.hint ? (
                                <span className="ml-2 text-xs text-muted-foreground">{option.hint}</span>
                              ) : null}
                            </span>
                            {isSelected ? (
                              <Check size={14} aria-hidden="true" className="shrink-0 text-brand-strong" />
                            ) : null}
                          </li>
                        )
                      })}
                  </ul>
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
    </Field>
  )
}
