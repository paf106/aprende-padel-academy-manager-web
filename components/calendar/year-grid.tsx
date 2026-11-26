'use client'

import { calendarMonthGrid } from '@/lib/core/dates'
import { cn } from '@/lib/core/cn'

import { formatter, WEEKDAYS, type CalendarEvent } from '@/components/calendar/shared'

export function YearGrid({
  date,
  byDay,
  today,
  onMonthClick,
}: {
  date: string
  byDay: Map<string, CalendarEvent[]>
  today: string
  onMonthClick: (month: string) => void
}) {
  const year = date.slice(0, 4)
  return (
    <div className="grid gap-6 p-5 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map((month) => {
        const name = formatter({ month: 'long', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))
        return (
          <div key={month} className="[contain-intrinsic-size:auto_13rem] [content-visibility:auto]">
            <button
              type="button"
              onClick={() => onMonthClick(month)}
              className="mb-2 cursor-pointer text-sm font-semibold capitalize hover:text-brand"
            >
              {name}
            </button>
            <div className="grid grid-cols-7 gap-y-1 text-center text-[0.75rem]">
              {WEEKDAYS.map((d) => (
                <span key={d} className="text-muted-foreground">
                  {d}
                </span>
              ))}
              {calendarMonthGrid(month).map((day) => {
                const inMonth = day.startsWith(month)
                const count = byDay.get(day)?.length ?? 0
                return (
                  <span
                    key={day}
                    className={cn(
                      'mx-auto grid size-6 place-items-center rounded-full tabular-nums',
                      !inMonth && 'invisible',
                      count > 0 && 'bg-brand-soft font-semibold text-brand-strong',
                      day === today && 'bg-brand text-brand-foreground',
                    )}
                  >
                    {Number(day.slice(8))}
                  </span>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
