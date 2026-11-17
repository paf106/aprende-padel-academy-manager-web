import { cn } from '@/lib/core/cn'
import { classStatusLabels } from '@/lib/core/labels'
import { type ClassStatus } from '@/lib/core/types'

type Tone = 'neutral' | 'brand' | 'info' | 'warning' | 'danger'

const tones: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground',
  brand: 'bg-success-soft text-success',
  info: 'bg-info-soft text-info',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
}

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: Tone
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  )
}

const classTone: Record<ClassStatus, Tone> = { pending: 'info', completed: 'brand', cancelled: 'danger' }
export function ClassStatusBadge({ status }: { status: ClassStatus }) {
  return <Badge tone={classTone[status]}>{classStatusLabels[status]}</Badge>
}

export type PaymentStatus = 'paid' | 'partial' | 'pending' | 'none'
const paymentTone: Record<PaymentStatus, Tone> = {
  paid: 'brand',
  partial: 'warning',
  pending: 'danger',
  none: 'neutral',
}
export const paymentLabel: Record<PaymentStatus, string> = {
  paid: 'Pagado',
  partial: 'Parcial',
  pending: 'No pagado',
  none: 'Sin importe',
}
export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={paymentTone[status]}>{paymentLabel[status]}</Badge>
}

/** A teacher settlement is either paid or still pending: it is not a charge that nobody paid. */
export function SettlementStatusBadge({ paid, empty = false }: { paid: boolean; empty?: boolean }) {
  if (empty && !paid) return <Badge tone="neutral">Sin clases</Badge>
  return <Badge tone={paid ? 'brand' : 'warning'}>{paid ? 'Pagada' : 'Pendiente'}</Badge>
}

/** Active or deactivated ("de baja"): the same words in every list, profile and filter. */
export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? 'brand' : 'neutral'}>{active ? 'Activo' : 'De baja'}</Badge>
}
