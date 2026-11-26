'use client'

import { calendarMonthGrid } from '@/lib/core/dates'
import { cn } from '@/lib/core/cn'

import { WEEKDAYS, type CalendarEvent } from '@/components/calendar/shared'
import { EventBlock } from '@/components/calendar/event-block'

export function MonthGrid({
  date,
  byDay,
  today,
  timeZone,
  onEventClick,
  onDaySelect,
  selectedId,
  onDayClick,
}: {
  date: string
  byDay: Map<string, CalendarEvent[]>
  today: string
  timeZone: string
  onEventClick?: (event: CalendarEvent) => void
  onDaySelect?: (date: string) => void
  selectedId?: string | null
  onDayClick: (day: string) => void
}) {
  const month = date.slice(0, 7)
  const cells = calendarMonthGrid(month)
  return (
    <div>
      <div className="grid grid-cols-7 border-b border-border text-center text-xs text-muted-foreground">
        {WEEKDAYS.map((d) => (
          <span key={d} className="py-2 font-medium">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((day) => {
          const events = byDay.get(day) ?? []
          const inMonth = day.startsWith(month)
          return (
            <div
              key={day}
              onClick={(event) => {
                if (event.target === event.currentTarget) onDaySelect?.(day)
              }}
              className={cn(
                'min-h-28 border-b border-r border-border p-1.5 [&:nth-child(7n)]:border-r-0 [&:nth-last-child(-n+7)]:border-b-0',
                !inMonth && 'bg-muted/40',
              )}
            >
              <button
                type="button"
                aria-label={`Ver ${day}`}
                onClick={() => onDayClick(day)}
                className={cn(
                  'mb-1 grid size-7 cursor-pointer place-items-center rounded-full text-[0.8125rem] hover:bg-muted',
                  day === today && 'bg-brand font-semibold text-brand-foreground hover:bg-brand',
                  !inMonth && day !== today && 'text-muted-foreground',
                )}
              >
                {Number(day.slice(8))}
              </button>
              <div className="grid gap-0.5">
                {events.slice(0, 3).map((event) => (
                  <EventBlock
                    key={event.id}
                    event={event}
                    compact
                    timeZone={timeZone}
                    selected={selectedId === event.id}
                    onClick={onEventClick}
                  />
                ))}
                {events.length > 3 ? (
                  <button
                    type="button"
                    onClick={() => onDayClick(day)}
                    className="cursor-pointer px-1 text-left text-[0.75rem] font-medium text-muted-foreground hover:text-foreground"
                  >
                    +{events.length - 3} más
                  </button>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
