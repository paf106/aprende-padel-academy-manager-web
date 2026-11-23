import { describe, expect, it } from 'vitest'
import { centsToInput, inputToCents } from './money'

describe('money fields', () => {
  it('writes cents with a decimal comma', () => {
    expect(centsToInput(4500)).toBe('45,00')
    expect(centsToInput(1250)).toBe('12,50')
  })
  it('reads what a person types', () => {
    expect(inputToCents('45')).toBe(4500)
    expect(inputToCents('45,5')).toBe(4550)
    expect(inputToCents(' 45.50 ')).toBe(4550)
    expect(inputToCents('0,01')).toBe(1)
  })
  it('refuses anything that is not an amount', () => {
    for (const text of ['', 'abc', '-5', '1,234', '1e3', '12,5,1']) expect(inputToCents(text)).toBeNull()
  })
})
