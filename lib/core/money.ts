const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })

export function formatMoney(amountCents: number) {
  return euros.format(amountCents / 100)
}

/** Cents as text for a form field or a CSV, with the Spanish decimal comma: 4500 becomes "45,00". */
export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')

/** What a person typed in a money field ("45", "45,5", "45.50") as cents, or null when it is not an amount. */
export function inputToCents(text: string): number | null {
  const cleaned = text.trim().replace(/\s/g, '').replace(',', '.')
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null
  return Math.round(Number(cleaned) * 100)
}
