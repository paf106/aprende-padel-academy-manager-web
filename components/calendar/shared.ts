import type { ClassDuration } from '@/lib/core/types'

export type CalendarTone =
  'brand' | 'info' | 'danger' | 'warning' | 'neutral' | 'teal' | 'indigo' | 'pink' | 'slate'

const formatters = new Map<string, Intl.DateTimeFormat>()
export function formatter(options: Intl.DateTimeFormatOptions) {
  const key = JSON.stringify(options)
  let known = formatters.get(key)
  if (!known) {
    known = new Intl.DateTimeFormat('es-ES', options)
    formatters.set(key, known)
  }
  return known
}

export type CalendarEvent = {
  id: string
  title: string
  subtitle?: string
  startsAt: string
  endsAt: string
  tone?: CalendarTone
  muted?: boolean
  /** Said to screen readers next to the date and time, so the state is not only a colour. */
  statusLabel?: string
}

export const toneClasses: Record<CalendarTone, string> = {
  brand: 'border-success bg-success-soft text-success',
  info: 'border-info bg-info-soft text-info',
  danger: 'border-danger bg-danger-soft text-danger',
  warning: 'border-warning bg-warning-soft text-warning',
  neutral: 'border-muted-foreground bg-muted text-foreground',
  teal: 'border-hue-teal bg-hue-teal-soft text-hue-teal',
  indigo: 'border-hue-indigo bg-hue-indigo-soft text-hue-indigo',
  pink: 'border-hue-pink bg-hue-pink-soft text-hue-pink',
  slate: 'border-hue-slate bg-hue-slate-soft text-hue-slate',
}

export const START_HOUR = 7
export const END_HOUR = 23
export const PX_PER_HOUR = 56
export const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
export const SLOT_MINUTES = 30

export type SlotSelection = { date: string; start: string; duration: ClassDuration }
export type CalendarDraft = { date: string; start: string; duration: number; title?: string }

export const formatTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
export const parseTime = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}
