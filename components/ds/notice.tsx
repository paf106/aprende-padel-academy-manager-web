import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/core/cn'

const tones = {
  neutral: 'bg-muted text-muted-foreground',
  warning: 'bg-warning-soft text-warning',
  error: 'bg-danger-soft text-danger',
  success: 'bg-success-soft text-success',
} as const

/** A short message inside a form, drawer or page: one look for every tone. Errors are announced at once. */
export function Notice({
  children,
  tone = 'neutral',
  className,
  live = false,
  icon: Icon,
}: {
  children: React.ReactNode
  tone?: keyof typeof tones
  className?: string
  /** Announce changes to the message politely (a count that updates while the user changes the form). */
  live?: boolean
  /** A symbol before the text, for a message that is the headline of a page rather than a line in a form. */
  icon?: LucideIcon
}) {
  const role = tone === 'error' ? 'alert' : tone !== 'neutral' || live ? 'status' : undefined
  if (Icon) {
    return (
      <div
        role={role}
        className={cn('flex items-start gap-3 rounded-card px-4 py-3 text-sm', tones[tone], className)}
      >
        <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        <span>{children}</span>
      </div>
    )
  }
  return (
    <p className={cn('rounded-xl px-3 py-2 text-sm', tones[tone], className)} role={role}>
      {children}
    </p>
  )
}
