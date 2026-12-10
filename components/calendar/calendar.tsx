'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSlidingPill } from '@/components/ds/tabs'
import {
  calendarHeadingLabel,
  localDateInTimeZone,
  localTimeInTimeZone,
  type CalendarView,
  ORG_TIME_ZONE,
} from '@/lib/core/dates'
import { shiftDate, weekDays } from '@/lib/core/calendar-nav'
import { cn } from '@/lib/core/cn'

import {
  START_HOUR,
  PX_PER_HOUR,
  type CalendarEvent,
  type SlotSelection,
  type CalendarDraft,
} from '@/components/calendar/shared'
import { MonthGrid } from '@/components/calendar/month-grid'
import { TimeGrid } from '@/components/calendar/time-grid'
import { YearGrid } from '@/components/calendar/year-grid'

export type { CalendarDraft, CalendarEvent, CalendarTone, SlotSelection } from '@/components/calendar/shared'

const VIEW_LABELS: Record<CalendarView, string> = { day: 'Día', week: 'Semana', month: 'Mes', year: 'Año' }

export function Calendar({
  events,
  date,
  today,
  view,
  timeZone = ORG_TIME_ZONE,
  onDateChange,
  onViewChange,
  onEventClick,
  onSlotSelect,
  onDaySelect,
  draft,
  selectedId,
}: {
  events: readonly CalendarEvent[]
  date: string
  today: string
  view: CalendarView
  timeZone?: string
  onDateChange: (date: string) => void
  onViewChange: (view: CalendarView) => void
  onEventClick?: (event: CalendarEvent) => void
  onSlotSelect?: (slot: SlotSelection) => void
  onDaySelect?: (date: string) => void
  draft?: CalendarDraft | null
  selectedId?: string | null
}) {
  const pill = useSlidingPill()
  // Which way the calendar moved, for the new days to come in from that side (none when only the view changed).
  const [nav, setNav] = useState<{ date: string; view: CalendarView; dir: 'none' | 'next' | 'prev' }>({
    date,
    view,
    dir: 'none',
  })
  let dir = nav.dir
  if (nav.date !== date || nav.view !== view) {
    dir = nav.view !== view ? 'none' : date > nav.date ? 'next' : 'prev'
    setNav({ date, view, dir })
  }
  const scroller = useRef<HTMLDivElement>(null)
  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const event of events) {
      const day = localDateInTimeZone(event.startsAt, timeZone)
      map.set(day, [...(map.get(day) ?? []), event])
    }
    for (const list of map.values()) list.sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    return map
  }, [events, timeZone])

  const byDayRef = useRef(byDay)
  useEffect(() => {
    byDayRef.current = byDay
  })

  useEffect(() => {
    const node = scroller.current
    if (!node || (view !== 'day' && view !== 'week')) return
    const days = view === 'day' ? [date] : weekDays(date)
    let minutes = days.includes(today) ? localTimeInTimeZone(new Date(), timeZone) - 60 : null
    if (minutes === null) {
      const starts = days.flatMap((day) =>
        (byDayRef.current.get(day) ?? []).map((e) => localTimeInTimeZone(e.startsAt, timeZone)),
      )
      minutes = starts.length ? Math.min(...starts) - 30 : 8 * 60
    }
    node.scrollTop = Math.max(0, ((minutes - START_HOUR * 60) / 60) * PX_PER_HOUR)
  }, [view, date, today, timeZone])

  return (
    <section aria-label="Calendario" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onDateChange(today)}
            className="h-10 cursor-pointer rounded-full border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
          >
            Hoy
          </button>
          <button
            type="button"
            aria-label="Anterior"
            onClick={() => onDateChange(shiftDate(date, view, -1))}
            className="grid size-9 max-sm:size-11 cursor-pointer place-items-center rounded-full hover:bg-muted"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Siguiente"
            onClick={() => onDateChange(shiftDate(date, view, 1))}
            className="grid size-9 max-sm:size-11 cursor-pointer place-items-center rounded-full hover:bg-muted"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
        <h2 className="text-lg font-semibold first-letter:uppercase" aria-live="polite">
          {calendarHeadingLabel(date, view)}
        </h2>
        <div
          role="group"
          aria-label="Vista"
          {...pill.listProps}
          className="ml-auto flex rounded-full border border-border bg-card p-0.5"
        >
          {(Object.keys(VIEW_LABELS) as CalendarView[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              style={pill.itemStyle(view === key)}
              onClick={() => onViewChange(key)}
              className={cn(
                'h-8 max-sm:h-11 cursor-pointer rounded-full px-3.5 text-[0.8125rem] font-medium transition-colors',
                view === key ? 'text-brand-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {VIEW_LABELS[key]}
            </button>
          ))}
        </div>
      </div>
      <div
        ref={scroller}
        data-dir={dir}
        className="min-h-0 flex-1 overflow-auto rounded-card border border-border bg-card shadow-card"
      >
        {view === 'day' || view === 'week' ? (
          <TimeGrid
            days={view === 'day' ? [date] : weekDays(date)}
            byDay={byDay}
            today={today}
            timeZone={timeZone}
            onEventClick={onEventClick}
            onSlotSelect={onSlotSelect}
            draft={draft}
            selectedId={selectedId}
          />
        ) : null}
        {view === 'month' ? (
          <div key={date.slice(0, 7)} className="cal-enter">
            <MonthGrid
              date={date}
              byDay={byDay}
              today={today}
              timeZone={timeZone}
              onEventClick={onEventClick}
              onDaySelect={onDaySelect}
              selectedId={selectedId}
              onDayClick={(day) => {
                onDateChange(day)
                onViewChange('day')
              }}
            />
          </div>
        ) : null}
        {view === 'year' ? (
          <div key={date.slice(0, 4)} className="cal-enter">
            <YearGrid
              date={date}
              byDay={byDay}
              today={today}
              onMonthClick={(month) => {
                onDateChange(`${month}-01`)
                onViewChange('month')
              }}
            />
          </div>
        ) : null}
      </div>
    </section>
  )
}
