import { describe, expect, it } from 'vitest'
import { oneOf } from './url-state'

describe('oneOf', () => {
  it('keeps a known value and drops anything else', () => {
    expect(oneOf('week', ['day', 'week'] as const)).toBe('week')
    expect(oneOf('year', ['day', 'week'] as const)).toBeUndefined()
    expect(oneOf(undefined, ['day', 'week'] as const)).toBeUndefined()
  })
})
