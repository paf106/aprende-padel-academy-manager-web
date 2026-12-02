import { describe, expect, it } from 'vitest'
import { cancellationSummary } from '@/lib/payments/cancellation-policy'
import { withoutError } from '@/lib/ui/field-errors'

describe('cancellationSummary', () => {
  it('says what happens to the teacher and to the students for each kind of reason', () => {
    expect(cancellationSummary('rain')).toBe('No se paga al profesor. Los descuentos se recalculan.')
    expect(cancellationSummary('no_show')).toBe('Se paga al profesor. Se cobra a los alumnos.')
    expect(cancellationSummary('single_attendee')).toContain('El alumno que podía venir no paga')
  })
})

describe('withoutError', () => {
  it('drops only the field that was edited', () => {
    expect(withoutError({ a: 'x', b: 'y' }, 'a')).toEqual({ b: 'y' })
  })
  it('keeps the same object when there was no error to drop', () => {
    const errors = { b: 'y' }
    expect(withoutError(errors, 'a')).toBe(errors)
  })
})
