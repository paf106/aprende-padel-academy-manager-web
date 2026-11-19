const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })

export function formatMoney(amountCents: number) {
  return euros.format(amountCents / 100)
}
