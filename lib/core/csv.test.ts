import { describe, expect, it } from 'vitest'
import { safeCsvCell } from './csv'

describe('safeCsvCell', () => {
  it('neutralises text that starts like a formula', () => {
    expect(safeCsvCell('=HYPERLINK("x")')).toBe(`'=HYPERLINK("x")`)
    expect(safeCsvCell('+34 600')).toBe("'+34 600")
    expect(safeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)")
    expect(safeCsvCell('-cmd|calc')).toBe("'-cmd|calc")
  })
  it('keeps names, numbers and negative amounts as they are', () => {
    expect(safeCsvCell('Ana Pérez')).toBe('Ana Pérez')
    expect(safeCsvCell('-75,00')).toBe('-75,00')
    expect(safeCsvCell(12)).toBe('12')
  })
})
