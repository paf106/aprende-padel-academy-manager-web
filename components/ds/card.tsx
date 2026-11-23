import Link from 'next/link'
import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/core/cn'

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card border border-border bg-card shadow-card', className)} {...props} />
}

export function BentoGrid({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-6 lg:grid-cols-12', className)}
      {...props}
    />
  )
}

const spans = {
  sm: 'md:col-span-3 lg:col-span-3',
  md: 'md:col-span-3 lg:col-span-4',
  lg: 'md:col-span-6 lg:col-span-6',
  xl: 'md:col-span-6 lg:col-span-8',
  full: 'md:col-span-6 lg:col-span-12',
} as const

export function BentoCard({
  span = 'md',
  title,
  action,
  compact = false,
  className,
  children,
}: {
  span?: keyof typeof spans
  title?: string
  action?: ReactNode
  /** A number card: half width on phones, smaller padding. */
  compact?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <Card
      className={cn(
        'relative flex flex-col gap-3',
        compact ? 'col-span-1 p-4 sm:p-5' : 'col-span-2 p-5',
        spans[span],
        className,
      )}
    >
      {title || action ? (
        <header className="flex items-center justify-between gap-3">
          {title ? <h2 className="text-sm font-semibold text-muted-foreground">{title}</h2> : <span />}
          {action}
        </header>
      ) : null}
      {children}
    </Card>
  )
}

/** With `href`, the whole card (its BentoCard) is the link, so a number leads to the list that explains it. */
export function Stat({
  value,
  label,
  hint,
  href,
}: {
  value: ReactNode
  label: string
  hint?: ReactNode
  href?: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</span>
      {href ? (
        <Link
          href={href}
          className="text-sm text-muted-foreground after:absolute after:inset-0 after:rounded-card hover:text-foreground hover:underline"
        >
          {label}
        </Link>
      ) : (
        <span className="text-sm text-muted-foreground">{label}</span>
      )}
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </div>
  )
}
