'use client'

import { cn } from '@/lib/core/cn'

import { formatter, toneClasses, type CalendarEvent } from '@/components/calendar/shared'

export function EventBlock({
  event,
  selected,
  onClick,
  className,
  style,
  compact,
  timeZone,
}: {
  event: CalendarEvent
  selected: boolean
  onClick?: (event: CalendarEvent) => void
  className?: string
  style?: React.CSSProperties
  compact?: boolean
  timeZone: string
}) {
  const time = formatter({ timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(event.startsAt))
  return (
    <button
      type="button"
      onClick={() => onClick?.(event)}
      style={style}
      aria-pressed={selected}
      className={cn(
        'cursor-pointer overflow-hidden rounded-lg border-l-[3px] px-2 py-1 text-left text-xs leading-tight transition-shadow hover:shadow-md',
        toneClasses[event.tone ?? 'brand'],
        event.muted && 'line-through decoration-1',
        selected && 'ring-2 ring-foreground/70',
        className,
      )}
    >
      <span className="sr-only">
        {`${formatter({ timeZone, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(event.startsAt))}, ${time}. ${event.statusLabel ? `${event.statusLabel}. ` : ''}`}
      </span>
      <span className="block truncate font-semibold">
        {compact ? <span className="mr-1 tabular-nums">{time}</span> : null}
        {event.title}
      </span>
      {!compact && event.subtitle ? <span className="block truncate">{event.subtitle}</span> : null}
    </button>
  )
}
