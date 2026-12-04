'use client'

import { useId, useState } from 'react'
import { useFieldControl } from '@/components/ds/field-context'
import { Input } from '@/components/ds/input'
import { inputToCents } from '@/lib/core/money'

const euros = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')

/** Money field in euros that edits integer cents. Empty means "no value" and commits null. */
export function MoneyInput({
  valueCents,
  onCommit,
  className,
  'aria-label': ariaLabel,
  id,
  placeholder = '—',
}: {
  valueCents: number | null
  onCommit: (cents: number | null) => void
  className?: string
  'aria-label'?: string
  id?: string
  placeholder?: string
}) {
  const control = useFieldControl()
  const [text, setText] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  const messageId = useId()
  const shown = text ?? (valueCents === null ? '' : euros(valueCents))

  const commit = () => {
    if (text === null) return
    const trimmed = text.trim()
    if (trimmed === '') {
      setText(null)
      setInvalid(false)
      onCommit(null)
      return
    }
    const cents = inputToCents(trimmed)
    // What was typed stays on screen with the reason, instead of silently going back to the old amount.
    if (cents === null) {
      setInvalid(true)
      return
    }
    setText(null)
    setInvalid(false)
    onCommit(cents)
  }

  return (
    <>
      <Input
        id={id ?? control?.controlId}
        aria-label={ariaLabel}
        aria-invalid={invalid || control?.invalid || undefined}
        // The text on screen is not an amount: the form must not be sent with the old value behind it.
        data-unparsed={invalid || undefined}
        aria-describedby={
          [invalid ? messageId : null, control?.describedBy].filter(Boolean).join(' ') || undefined
        }
        inputMode="decimal"
        placeholder={placeholder}
        className={className}
        value={shown}
        onChange={(event) => {
          setText(event.target.value)
          setInvalid(false)
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            commit()
          }
        }}
      />
      {invalid ? (
        <p id={messageId} role="alert" className="mt-1 text-[0.8125rem] text-danger">
          Escribe un importe como 12,50.
        </p>
      ) : null}
    </>
  )
}
