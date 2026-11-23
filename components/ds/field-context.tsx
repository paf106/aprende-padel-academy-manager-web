'use client'

import { createContext, useContext } from 'react'

/** What a Field tells the single control inside it, so the control, its label and its message are linked. */
export type FieldControl = {
  controlId: string
  invalid: boolean
  describedBy?: string
}

export const FieldControlContext = createContext<FieldControl | null>(null)

/** The id, validity and message link of the Field around this control (null outside a Field). */
export const useFieldControl = () => useContext(FieldControlContext)
