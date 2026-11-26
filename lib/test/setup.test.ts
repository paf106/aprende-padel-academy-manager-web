import { describe, expect, it } from 'vitest'
import { localTodayInTimeZone } from '@/lib/core/dates'

describe('test setup', () => {
  it('runs every test on the same day, whatever the day it really is', () => {
    expect(localTodayInTimeZone('Europe/Madrid')).toBe('2026-11-16')
    expect(new Date().getFullYear()).toBe(2026)
  })
})
