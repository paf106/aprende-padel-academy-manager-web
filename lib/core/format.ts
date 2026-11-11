/** Hours with the Spanish decimal comma: 1,5 instead of 1.5. */
export function formatHours(hours: number) {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(hours)
}
