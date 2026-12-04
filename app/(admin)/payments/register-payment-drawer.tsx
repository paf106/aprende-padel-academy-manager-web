'use client'

import { useRef, useState } from 'react'
import { Button } from '@/components/ds/button'
import { Drawer } from '@/components/ds/drawer'
import { SelectField, TextField } from '@/components/ds/field'
import { Notice } from '@/components/ds/notice'
import { useToast } from '@/components/ds/toast'
import { paymentMethodLabels } from '@/lib/core/labels'
import { centsToInput, formatMoney, inputToCents } from '@/lib/core/money'
import type { PaymentMethod } from '@/lib/core/types'
import type { Charge } from '@/lib/data/billing'
import { paymentSurplusCents, samePayment } from '@/lib/data/ledger-rules'
import { useAppData } from '@/lib/data/provider'
import { paymentInputError } from '@/lib/payments/payment-input'
import { monthLabel } from './month-picker'

/**
 * Registers a payment of one account. It is mounted with a `key` per account, so each account starts with its own
 * amount; "Registrar y siguiente" hands over to `onNext` with the next account that still owes something.
 */
export function RegisterPaymentDrawer({
  charge,
  month,
  today,
  next,
  onNext,
  onClose,
}: {
  charge: Charge
  month: string
  today: string
  next: Charge | undefined
  onNext: (charge: Charge) => void
  onClose: () => void
}) {
  const toast = useToast()
  const { billing, actions, payments } = useAppData()
  const [amount, setAmount] = useState(centsToInput(charge.balanceCents))
  const [method, setMethod] = useState<PaymentMethod>(billing.allowedPaymentMethods[0] ?? 'cash')
  const [paidOn, setPaidOn] = useState(today)
  // One message per field of the payment form, so each error is under the field that has it.
  const [errors, setErrors] = useState<{ amount?: string; method?: string; date?: string }>({})
  const registering = useRef(false)

  const sameDayPayment = samePayment(payments, {
    accountId: charge.account.id,
    month,
    paidOn,
    amountCents: inputToCents(amount),
  })

  const register = (andNext = false) => {
    if (registering.current) return
    const cents = inputToCents(amount)
    if (cents === null || cents <= 0) {
      setErrors({ amount: 'Introduce un importe mayor que cero, por ejemplo 25,50.' })
      document.getElementById('pay-amount')?.focus()
      return
    }
    const invalid = paymentInputError(
      { month, amountCents: cents, method, paidOn },
      billing.allowedPaymentMethods,
      today,
    )
    if (invalid) {
      const field = invalid.field === 'month' ? 'amount' : invalid.field
      setErrors({ [field]: invalid.message })
      if (field !== 'method') document.getElementById(field === 'date' ? 'pay-date' : 'pay-amount')?.focus()
      return
    }
    const surplus = paymentSurplusCents(charge, cents)
    // A second tap on a phone must not enter the same payment twice: the ledger cannot be edited, only voided.
    registering.current = true
    setTimeout(() => {
      registering.current = false
    }, 800)
    actions.addPayment({ accountId: charge.account.id, month, amountCents: cents, method, paidOn })
    if (andNext && next) onNext(next)
    else onClose()
    toast(
      surplus > 0
        ? `Pago registrado. ${formatMoney(surplus)} quedan como saldo a favor para el mes siguiente.`
        : `Pago de ${monthLabel(month)} registrado.`,
    )
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title="Registrar pago"
      description={`${charge.account.name} · pendiente ${formatMoney(charge.balanceCents)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Volver
          </Button>
          {next ? (
            <Button variant="secondary" onClick={() => register(true)}>
              Registrar y siguiente
            </Button>
          ) : null}
          <Button onClick={() => register()}>Registrar pago</Button>
        </>
      }
    >
      <div className="grid gap-5">
        <TextField
          label="Importe (€)"
          id="pay-amount"
          inputMode="decimal"
          data-autofocus
          value={amount}
          error={errors.amount}
          onChange={(e) => {
            setAmount(e.target.value)
            setErrors(({ amount: _edited, ...rest }) => rest)
          }}
        />
        <SelectField
          label="Método"
          error={errors.method}
          value={method}
          onChange={(v) => {
            setMethod(v as PaymentMethod)
            setErrors(({ method: _edited, ...rest }) => rest)
          }}
          options={billing.allowedPaymentMethods.map((value) => ({
            value,
            label: paymentMethodLabels[value],
          }))}
        />
        <TextField
          label="Fecha"
          id="pay-date"
          type="date"
          value={paidOn}
          error={errors.date}
          onChange={(e) => {
            setPaidOn(e.target.value)
            setErrors(({ date: _edited, ...rest }) => rest)
          }}
        />
        {sameDayPayment ? (
          <Notice tone="warning">
            Ya hay un pago de {formatMoney(sameDayPayment.amountCents)} de esta cuenta con la misma fecha. Si
            es otro, sigue; si no, pulsa Volver para no duplicarlo.
          </Notice>
        ) : null}
        <Notice>
          Los pagos son un registro inmutable: no se pueden editar ni borrar. Si te pasas, el excedente queda
          como saldo a favor.
        </Notice>
      </div>
    </Drawer>
  )
}
