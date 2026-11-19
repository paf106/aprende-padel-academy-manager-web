import { Notice } from '@/components/ds/notice'

const toneOf = { error: 'error', success: 'success', info: 'warning' } as const

/** Kept for the forms that already use it; new code uses Notice. */
export function FormMessage({
  children,
  tone = 'error',
}: {
  children: React.ReactNode
  tone?: keyof typeof toneOf
}) {
  return <Notice tone={toneOf[tone]}>{children}</Notice>
}
