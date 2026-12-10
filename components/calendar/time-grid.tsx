'use client'

import { useMemo, useState, useSyncExternalStore } from 'react'
import { localTimeInTimeZone } from '@/lib/core/dates'
import { freeDurationAt, layoutDayEvents, type BusyRange } from '@/lib/core/calendar'
import { cn } from '@/lib/core/cn'
import type { ClassDuration } from '@/lib/core/types'

import {
  formatter,
  START_HOUR,
  END_HOUR,
  PX_PER_HOUR,
  SLOT_MINUTES,
  formatTime,
  parseTime,
  type CalendarEvent,
  type SlotSelection,
  type CalendarDraft,
} from '@/components/calendar/shared'
import { EventBlock } from '@/components/calendar/event-block'

function subscribeMinute(onChange: () => void) {
  const id = setInterval(onChange, 20_000)
  return () => clearInterval(id)
}
const currentMinute = () => Math.floor(Date.now() / 60_000)

/** Minutes since midnight in the given time zone, refreshed every minute. Null on the server. */
function useNowMinutes(timeZone: string) {
  const minute = useSyncExternalStore(subscribeMinute, currentMinute, () => 0)
  return minute === 0 ? null : localTimeInTimeZone(new Date(minute * 60_000), timeZone)
}

export function TimeGrid({
  days,
  byDay,
  today,
  timeZone,
  onEventClick,
  onSlotSelect,
  draft,
  selectedId,
}: {
  days: string[]
  byDay: Map<string, CalendarEvent[]>
  today: string
  timeZone: string
  onEventClick?: (event: CalendarEvent) => void
  onSlotSelect?: (slot: SlotSelection) => void
  draft?: CalendarDraft | null
  selectedId?: string | null
}) {
  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i)
  const height = hours.length * PX_PER_HOUR
  const nowMinutes = useNowMinutes(timeZone)
  const [hover, setHover] = useState<{ day: string; minutes: number } | null>(null)
  const [drag, setDrag] = useState<{ day: string; start: number; duration: ClassDuration } | null>(null)

  const minutesAt = (event: React.PointerEvent<HTMLDivElement>) => {
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top
    const raw = START_HOUR * 60 + Math.floor(((y / PX_PER_HOUR) * 60) / SLOT_MINUTES) * SLOT_MINUTES
    return Math.min(Math.max(raw, START_HOUR * 60), END_HOUR * 60 - SLOT_MINUTES)
  }

  const ghost = drag
    ? { day: drag.day, start: drag.start, duration: drag.duration }
    : draft
      ? { day: draft.date, start: parseTime(draft.start), duration: draft.duration }
      : null
  // Positions of the events and the busy ranges only change with the events: moving the pointer must not redo them.
  const columns = useMemo(
    () =>
      new Map(
        days.map((day) => {
          const events = byDay.get(day) ?? []
          return [
            day,
            {
              events,
              placements: layoutDayEvents(
                events.map((e) => ({ id: e.id, startsAt: e.startsAt, endsAt: e.endsAt, timeZone })),
                { startHour: START_HOUR, endHour: END_HOUR, pixelsPerHour: PX_PER_HOUR, timeZone },
              ),
              busy: events.map((e): BusyRange => {
                const start = localTimeInTimeZone(e.startsAt, timeZone)
                const end = localTimeInTimeZone(e.endsAt, timeZone)
                return { start, end: end > start ? end : 24 * 60 }
              }),
              byId: new Map(events.map((e) => [e.id, e])),
            },
          ] as const
        }),
      ),
    [days, byDay, timeZone],
  )
  const showNow = nowMinutes !== null && days.includes(today)
  const nowTop = nowMinutes === null ? 0 : ((nowMinutes - START_HOUR * 60) / 60) * PX_PER_HOUR
  const nowVisible = showNow && nowTop >= 0 && nowTop <= height

  return (
    <div>
      <div className={cn('overflow-x-clip', days.length > 1 && 'min-w-[640px]')}>
        <div
          className="sticky top-0 z-30 grid border-b border-border bg-card"
          style={{ gridTemplateColumns: `56px repeat(${days.length}, 1fr)` }}
        >
          <span />
          {days.map((day) => {
            const label = formatter({ weekday: 'short', timeZone: 'UTC' }).format(
              new Date(`${day}T00:00:00Z`),
            )
            return (
              <div key={day} className="cal-enter py-2 text-center">
                <p className="text-xs uppercase text-muted-foreground">{label.replace('.', '')}</p>
                <p
                  className={cn(
                    'mx-auto mt-0.5 grid size-8 place-items-center rounded-full text-sm font-semibold',
                    day === today && 'bg-brand text-brand-foreground',
                  )}
                >
                  {Number(day.slice(8))}
                </p>
              </div>
            )
          })}
        </div>
        <div className="isolate grid" style={{ gridTemplateColumns: `56px repeat(${days.length}, 1fr)` }}>
          <div className="relative" style={{ height }}>
            {hours.map((hour) => (
              <span
                key={hour}
                className="absolute right-2 -translate-y-1/2 text-[0.75rem] tabular-nums text-muted-foreground"
                style={{ top: (hour - START_HOUR) * PX_PER_HOUR }}
              >
                {hour > START_HOUR ? `${String(hour).padStart(2, '0')}:00` : ''}
              </span>
            ))}
          </div>
          {days.map((day) => {
            const column = columns.get(day)
            if (!column) return null
            const { placements, busy, byId } = column
            const slotTop = (minutes: number) => ((minutes - START_HOUR * 60) / 60) * PX_PER_HOUR
            return (
              <div
                key={day}
                role="group"
                aria-label={formatter({
                  timeZone: 'UTC',
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                }).format(new Date(`${day}T00:00:00Z`))}
                className={cn('cal-enter relative border-l border-border', onSlotSelect && 'cursor-cell')}
                onPointerDown={(event) => {
                  if (!onSlotSelect || event.button !== 0 || event.target !== event.currentTarget) return
                  event.currentTarget.setPointerCapture(event.pointerId)
                  const start = minutesAt(event)
                  if (freeDurationAt(busy, start) === 0) return
                  setDrag({ day, start, duration: 60 })
                }}
                onPointerMove={(event) => {
                  if (!onSlotSelect) return
                  if (drag && drag.day === day) {
                    const raw = minutesAt(event) - drag.start + SLOT_MINUTES
                    const fits = freeDurationAt(busy, drag.start) >= 90
                    setDrag({ ...drag, duration: raw >= 90 && fits ? 90 : 60 })
                  } else if (!drag) {
                    const minutes = minutesAt(event)
                    const free = event.target === event.currentTarget ? freeDurationAt(busy, minutes) : 0
                    setHover((current) =>
                      free <= 0
                        ? null
                        : current?.day === day && current.minutes === minutes
                          ? current
                          : { day, minutes },
                    )
                  }
                }}
                onPointerUp={(event) => {
                  if (!drag || drag.day !== day) return
                  event.currentTarget.releasePointerCapture(event.pointerId)
                  onSlotSelect?.({ date: day, start: formatTime(drag.start), duration: drag.duration })
                  setDrag(null)
                }}
                onPointerCancel={() => setDrag(null)}
                onPointerLeave={() => setHover((current) => (current?.day === day ? null : current))}
                style={{
                  height,
                  backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${PX_PER_HOUR - 1}px, var(--border) ${PX_PER_HOUR - 1}px, var(--border) ${PX_PER_HOUR}px)`,
                }}
              >
                {placements
                  .filter((p) => !p.hidden)
                  .map((placement) => {
                    const event = byId.get(placement.id)
                    if (!event) return null
                    return (
                      <EventBlock
                        key={event.id}
                        event={event}
                        timeZone={timeZone}
                        selected={selectedId === event.id}
                        onClick={onEventClick}
                        className="absolute"
                        style={{
                          top: placement.top,
                          height: Math.max(placement.height - 2, 22),
                          left: `${placement.left}%`,
                          width: `${placement.width}%`,
                          zIndex: Math.min(placement.zIndex ?? 1, 9),
                        }}
                      />
                    )
                  })}
                {hover && hover.day === day && !drag && !ghost ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0.5 z-[1] flex items-start rounded-lg bg-brand-soft/70 px-2 pt-0.5 text-[0.75rem] font-medium text-brand-strong"
                    style={{ top: slotTop(hover.minutes), height: (PX_PER_HOUR * SLOT_MINUTES) / 60 }}
                  >
                    + {formatTime(hover.minutes)}
                  </div>
                ) : null}
                {ghost && ghost.day === day ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0.5 z-[10] overflow-hidden rounded-lg border-2 border-dashed border-brand bg-brand-soft/80 px-2 py-1 text-xs font-semibold text-brand-strong"
                    style={{ top: slotTop(ghost.start), height: (ghost.duration / 60) * PX_PER_HOUR - 2 }}
                  >
                    {draft?.title ?? 'Nueva clase'}
                    <span className="block font-normal tabular-nums opacity-80">
                      {formatTime(ghost.start)}–{formatTime(ghost.start + ghost.duration)}
                    </span>
                  </div>
                ) : null}
                {day === today && nowVisible ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-danger"
                    style={{ top: nowTop }}
                  >
                    <span className="absolute -left-1 -top-[3px] size-2 rounded-full bg-danger" />
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
