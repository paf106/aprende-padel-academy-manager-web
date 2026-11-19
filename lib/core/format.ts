/** Hours with the Spanish decimal comma: 1,5 instead of 1.5. */
export function formatHours(hours: number) {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(hours)
}

/** An ISO date (2026-11-09) as dd/mm/yyyy. */
export function formatDate(iso: string) {
  return iso.split('-').reverse().join('/')
}

/** A month (2026-11) as "noviembre de 2026". */
export function formatMonth(month: string) {
  return new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00Z`),
  )
}

/** "1 alumno", "2 alumnos": the noun agrees with the count. */
export function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}
