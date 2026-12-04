'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useRef, useState } from 'react'
import { useToast } from '@/components/ds/toast'
import type { ActionResult } from '@/lib/core/action-result'

/**
 * Runs a server action the way every screen of the panel wants it: one at a time (a second tap waits for the first),
 * a message when it worked, the reason when it did not (a toast, or `onError` for a form that shows it inline), and the
 * page data reloaded. A call that throws is reported with a generic message and logged.
 */
export function useServerAction() {
  const toast = useToast()
  const router = useRouter()
  const running = useRef(false)
  const [pending, setPending] = useState(false)

  const run = useCallback(
    async <T>(
      action: () => Promise<ActionResult<T>>,
      options: {
        message: (data: T) => string
        onSuccess?: (data: T) => void
        onError?: (error: string) => void
      },
    ) => {
      if (running.current) return false
      running.current = true
      setPending(true)
      const fail = options.onError ?? ((error: string) => toast(error, 'error'))
      try {
        const result = await action()
        if (!result.ok) {
          fail(result.error)
          return false
        }
        toast(options.message(result.data))
        router.refresh()
        options.onSuccess?.(result.data)
        return true
      } catch (error) {
        console.error('server action failed', error)
        fail('No se pudo completar la acción. Inténtalo de nuevo.')
        return false
      } finally {
        running.current = false
        setPending(false)
      }
    },
    [router, toast],
  )
  return { pending, run }
}
