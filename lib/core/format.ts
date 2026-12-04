const hoursFormat = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })
const monthShortFormat = new Intl.DateTimeFormat('es-ES', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
const monthNameFormat = new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'UTC' })
const monthFormat = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** Hours with the Spanish decimal comma: 1,5 instead of 1.5. */
export function formatHours(hours: number) {
  return hoursFormat.format(hours)
}

/** An ISO date (2026-11-09) as dd/mm/yyyy. */
export function formatDate(iso: string) {
  return iso.split('-').reverse().join('/')
}

/** A month (2026-11) as "noviembre de 2026". */
export function formatMonth(month: string) {
  return monthFormat.format(new Date(`${month}-01T00:00:00Z`))
}

/** "1 alumno", "2 alumnos": the noun agrees with the count. */
export function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

/** A month (2026-11) as "nov 2026", for tight places. */
export function formatMonthShort(month: string) {
  return monthShortFormat.format(new Date(`${month}-01T00:00:00Z`))
}

/** The short name of the month of an ISO date, without the dot: "nov". */
export function shortMonthName(iso: string) {
  return monthNameFormat.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`)).replace('.', '')
}
