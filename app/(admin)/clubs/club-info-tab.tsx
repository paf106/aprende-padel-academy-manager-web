'use client'

import { Check } from 'lucide-react'
import { Button } from '@/components/ds/button'
import { cn } from '@/lib/core/cn'
import {
  amenityIds,
  amenityLabels,
  weekdayLabels,
  weekdays,
  type Amenity,
  type TimeRange,
  type Weekday,
} from '@/lib/classes/opening-hours'
import { Field } from '@/components/ds/field'
import { Input } from '@/components/ds/input'
import type { ClubInput } from '@/lib/classes/club-schema'

/** The second tab of the venue form: facilities and opening hours. */
export function InfoTab({
  values,
  errors,
  set,
}: {
  values: ClubInput
  errors: Record<string, string>
  set: <K extends keyof ClubInput>(key: K, value: ClubInput[K]) => void
}) {
  const toggle = (id: Amenity) =>
    set(
      'amenities',
      values.amenities.includes(id) ? values.amenities.filter((a) => a !== id) : [...values.amenities, id],
    )
  const setDay = (day: Weekday, ranges: TimeRange[]) =>
    set('openingHours', { ...values.openingHours, [day]: ranges })
  const patch = (day: Weekday, index: number, change: Partial<TimeRange>) =>
    setDay(
      day,
      (values.openingHours[day] ?? []).map((r, i) => (i === index ? { ...r, ...change } : r)),
    )
  const copyMonday = () => {
    const monday = values.openingHours.mon ?? []
    set('openingHours', Object.fromEntries(weekdays.map((d) => [d, monday.map((r) => ({ ...r }))])))
  }

  return (
    <>
      <Field label="Instalaciones" error={errors.amenities}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Instalaciones">
          {amenityIds.map((id) => {
            const on = values.amenities.includes(id)
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(id)}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm max-sm:min-h-11',
                  on
                    ? 'border-brand bg-brand-soft font-medium text-brand-strong'
                    : 'border-border bg-card hover:border-foreground/50',
                )}
              >
                {on ? <Check size={14} aria-hidden="true" /> : null}
                {amenityLabels[id]}
              </button>
            )
          })}
        </div>
      </Field>
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">Horario de apertura</span>
          <Button variant="secondary" onClick={copyMonday}>
            Copiar el lunes al resto
          </Button>
        </div>
        {errors.openingHours ? <p className="text-xs text-danger">{errors.openingHours}</p> : null}
        {weekdays.map((day) => {
          const ranges = values.openingHours[day] ?? []
          return (
            <div key={day} className="grid gap-2 rounded-xl border border-border p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="w-24 text-sm font-medium">{weekdayLabels[day]}</span>
                {ranges.length === 0 ? (
                  <span className="flex-1 text-sm text-muted-foreground">Cerrado</span>
                ) : (
                  <span className="flex-1" />
                )}
                {ranges.length === 0 ? (
                  <Button variant="ghost" onClick={() => setDay(day, [{ open: '09:00', close: '22:00' }])}>
                    Abrir
                  </Button>
                ) : (
                  <Button variant="ghost" onClick={() => setDay(day, [])}>
                    Marcar cerrado
                  </Button>
                )}
              </div>
              {ranges.map((range, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    type="time"
                    aria-label={`${weekdayLabels[day]}: apertura del tramo ${index + 1}`}
                    value={range.open}
                    onChange={(e) => patch(day, index, { open: e.target.value })}
                    className="w-auto"
                  />
                  <span aria-hidden="true">–</span>
                  <Input
                    type="time"
                    aria-label={`${weekdayLabels[day]}: cierre del tramo ${index + 1}`}
                    value={range.close}
                    onChange={(e) => patch(day, index, { close: e.target.value })}
                    className="w-auto"
                  />
                  {index === 1 ? (
                    <Button
                      variant="ghost"
                      aria-label={`Quitar el segundo tramo del ${weekdayLabels[day].toLowerCase()}`}
                      onClick={() => setDay(day, ranges.slice(0, 1))}
                    >
                      Quitar
                    </Button>
                  ) : null}
                </div>
              ))}
              {ranges.length === 1 ? (
                <Button
                  variant="ghost"
                  className="w-fit"
                  onClick={() => setDay(day, [...ranges, { open: '17:00', close: '22:00' }])}
                >
                  Añadir segundo tramo
                </Button>
              ) : null}
            </div>
          )
        })}
      </div>
    </>
  )
}
