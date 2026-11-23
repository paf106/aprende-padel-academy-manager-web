import { describe, expect, it } from 'vitest'
import { attendanceLabels } from './labels'

describe('attendance wording', () => {
  it('uses the same verb for both answers', () => {
    expect(attendanceLabels.present).toBe('Asiste')
    expect(attendanceLabels.absent).toBe('No asiste')
  })
})
