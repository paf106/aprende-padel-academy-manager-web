import { useId, type ReactNode } from 'react'
import { Dropdown, type Option } from '@/components/ds/dropdown'
import { FieldControlContext } from '@/components/ds/field-context'
import { Input } from '@/components/ds/input'
import { cn } from '@/lib/core/cn'

export function Field({
  label,
  error,
  hint,
  htmlFor,
  messageId,
  children,
  className,
}: {
  label: string
  error?: string
  hint?: string
  htmlFor?: string
  /** Id given to the error or hint, so the control can point at it with aria-describedby. */
  messageId?: string
  children: ReactNode
  className?: string
}) {
  const generated = useId()
  const controlId = htmlFor ?? generated
  const messageKey = messageId ?? `${controlId}-message`
  const control = {
    controlId,
    invalid: Boolean(error),
    describedBy: error || hint ? messageKey : undefined,
  }
  return (
    <div className={className}>
      <label htmlFor={controlId} className="mb-1.5 block text-[0.8125rem] font-medium text-muted-foreground">
        {label}
      </label>
      <FieldControlContext.Provider value={control}>{children}</FieldControlContext.Provider>
      {error ? (
        <p id={messageKey} className="mt-1 text-[0.8125rem] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={messageKey} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function TextField({
  label,
  error,
  hint,
  id,
  className,
  ...props
}: { label: string; error?: string; hint?: string } & React.ComponentProps<'input'>) {
  const generated = useId()
  const inputId = id ?? generated
  const messageId = `${inputId}-message`
  return (
    <Field
      label={label}
      error={error}
      hint={hint}
      htmlFor={inputId}
      messageId={messageId}
      className={className}
    >
      <Input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? messageId : undefined}
        // The admin types other people's data: the browser must not offer their own details.
        autoComplete="off"
        spellCheck={props.type === 'email' || props.type === 'tel' ? false : undefined}
        autoCapitalize={props.type === 'email' ? 'none' : undefined}
        inputMode={props.type === 'tel' ? 'tel' : props.type === 'email' ? 'email' : undefined}
        {...props}
      />
    </Field>
  )
}

export function SelectField({
  label,
  error,
  hint,
  options,
  value,
  onChange,
  placeholder,
  className,
}: {
  label: string
  error?: string
  hint?: string
  options: readonly Option[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      <Dropdown
        aria-label={label}
        options={options}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        searchable={options.length > 6}
      />
    </Field>
  )
}

export function MultiSelectField({
  label,
  error,
  options,
  value,
  onChange,
  className,
}: {
  label: string
  error?: string
  options: readonly Option[]
  value: readonly string[]
  onChange: (value: string[]) => void
  className?: string
}) {
  return (
    <Field label={label} error={error} className={className}>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const selected = value.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() =>
                onChange(selected ? value.filter((v) => v !== option.value) : [...value, option.value])
              }
              className={cn(
                'h-8 max-sm:h-11 cursor-pointer rounded-full border px-3.5 text-[0.8125rem] font-medium transition-colors',
                selected
                  ? 'border-brand bg-brand-soft text-brand-strong'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </Field>
  )
}
