import { vi } from 'vitest'

// The tests run on a fixed day (a Monday in the middle of a month), so none of them depends on the day it runs:
// "today", the end of the month and the classes left in the month are always the same.
vi.setSystemTime(new Date('2026-11-16T10:00:00+01:00'))
