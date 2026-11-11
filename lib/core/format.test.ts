import { describe, expect, it } from 'vitest'
import { formatDate, formatHours, formatMonth } from '@/lib/core/format'

describe('format', () => {
  it('formats dates as dd/mm/yyyy', () => expect(formatDate('2026-11-09')).toBe('09/11/2026'))
  it('formats hours with a decimal comma', () => {
    expect(formatHours(1.5)).toBe('1,5')
    expect(formatHours(2)).toBe('2')
  })
  it('formats months in Spanish', () => expect(formatMonth('2026-11')).toBe('noviembre de 2026'))
})
