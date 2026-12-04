'use client'

import { useState } from 'react'
import { withoutError } from '@/lib/ui/field-errors'

/**
 * The values of a form and its errors by field. Editing a field removes the error it had (it no longer describes what
 * is there); `set` changes one field, `patch` several, and `clearErrors` is for forms that compute their own changes.
 */
export function useFormValues<V extends object>(initial: V | (() => V)) {
  const [values, setValues] = useState<V>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const clearErrors = (keys: readonly string[]) =>
    setErrors((current) => keys.reduce((rest, key) => withoutError(rest, key), current))

  const set = <K extends keyof V>(key: K, value: V[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    clearErrors([String(key)])
  }
  const patch = (changes: Partial<V>) => {
    setValues((current) => ({ ...current, ...changes }))
    clearErrors(Object.keys(changes))
  }
  return { values, setValues, errors, setErrors, set, patch, clearErrors }
}
