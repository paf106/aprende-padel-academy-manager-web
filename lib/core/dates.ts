const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>()
function getDateTimeFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}:${JSON.stringify(options)}`
  let formatter = dateTimeFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options)
    dateTimeFormatters.set(key, formatter)
  }
  return formatter
}

export function formatInClubTime(value: string, timeZone: string, options?: { timeOnly?: boolean }) {
  return getDateTimeFormatter(
    'es-ES',
    options?.timeOnly
      ? { timeZone, hour: '2-digit', minute: '2-digit' }
      : { timeZone, dateStyle: 'medium', timeStyle: 'short' },
  ).format(new Date(value))
}

export function localDateInTimeZone(value: string | Date, timeZone: string) {
  const parts = getDateTimeFormatter('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function localTimeInTimeZone(value: string | Date, timeZone: string) {
  const parts = getDateTimeFormatter('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value))
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
  return get('hour') * 60 + get('minute')
}

export function timeZoneOffsetLabel(timeZone: string, value: string | Date = new Date()) {
  const parts = getDateTimeFormatter('en-US', {
    timeZone,
    timeZoneName: 'shortOffset',
    hour: '2-digit',
  }).formatToParts(new Date(value))
  const offset = parts.find((part) => part.type === 'timeZoneName')?.value ?? 'GMT+0'
  const match = offset.match(/(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?/)
  if (!match) return 'GMT+00'
  const [, sign, hours, minutes = '00'] = match
  return `GMT${sign}${hours.padStart(2, '0')}${minutes === '00' ? '' : `:${minutes}`}`
}

export function localTodayInTimeZone(timeZone: string, now = new Date()) {
  return localDateInTimeZone(now, timeZone)
}

/** The organization always works in Madrid time, with summer time. */
export const ORG_TIME_ZONE = 'Europe/Madrid'

/** Today's date (YYYY-MM-DD) in the organization's time zone. */
export const todayInOrg = () => localTodayInTimeZone(ORG_TIME_ZONE)

export function calendarMonthGrid(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)
  const first = new Date(Date.UTC(year, monthNumber - 1, 1))
  const offset = (first.getUTCDay() + 6) % 7
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const rowCount = Math.ceil((offset + daysInMonth) / 7)
  const start = new Date(Date.UTC(year, monthNumber - 1, 1 - offset))
  return Array.from({ length: rowCount * 7 }, (_, index) => {
    const date = new Date(start)
    date.setUTCDate(start.getUTCDate() + index)
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
  })
}

export type CalendarView = 'day' | 'week' | 'month' | 'year'

export function calendarHeadingLabel(date: string, view: CalendarView) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) return ''
  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const value = new Date(Date.UTC(year, month - 1, day))
  if (value.getUTCFullYear() !== year || value.getUTCMonth() !== month - 1 || value.getUTCDate() !== day)
    return ''

  const monthName = (date: Date, long = false) => {
    const name = new Intl.DateTimeFormat('es-ES', {
      month: long ? 'long' : 'short',
      timeZone: 'UTC',
    }).format(date)
    return long ? name : name.replace(/\.$/, '')
  }
  if (view === 'year') return String(year)
  if (view === 'month') return `${monthName(value, true)} de ${year}`
  if (view === 'day') {
    return new Intl.DateTimeFormat('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(value)
  }

  const mondayOffset = (value.getUTCDay() + 6) % 7
  const start = new Date(value)
  start.setUTCDate(value.getUTCDate() - mondayOffset)
  const end = new Date(start)
  end.setUTCDate(start.getUTCDate() + 6)
  if (start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear()) {
    return `${monthName(start, true)} de ${start.getUTCFullYear()}`
  }
  if (start.getUTCFullYear() === end.getUTCFullYear()) {
    return `${monthName(start)} – ${monthName(end)} de ${end.getUTCFullYear()}`
  }
  return `${monthName(start)} ${start.getUTCFullYear()} – ${monthName(end)} ${end.getUTCFullYear()}`
}

/** Wall-clock time of an instant in a time zone, expressed as if it were UTC (for offset arithmetic). */
function wallClockAsUtc(instant: Date, timeZone: string) {
  const parts = getDateTimeFormatter('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant)
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'))
}

/** The instant at which the clocks of `timeZone` show `date` (YYYY-MM-DD) and `time` (HH:MM), summer time included. */
export function zonedInstant(date: string, time: string, timeZone: string) {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const wanted = Date.UTC(year, month - 1, day, hour, minute)
  let guess = wanted
  for (let attempt = 0; attempt < 2; attempt++) {
    guess += wanted - wallClockAsUtc(new Date(guess), timeZone)
  }
  return new Date(guess)
}

/** A real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

/** A time of day written as HH:MM, 00:00 to 23:59. */
export const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

/** A month written as YYYY-MM. */
export const isMonth = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
