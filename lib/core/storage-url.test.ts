import { describe, expect, it } from 'vitest'
import { isOwnStorageUrl } from '@/lib/core/image'

const BASE = 'https://abc.supabase.co'
const url = (path: string) => `${BASE}/storage/v1/object/public/club-photos/${path}`

describe('isOwnStorageUrl', () => {
  it('accepts a file of the bucket, and of the folder of the organization when asked', () => {
    expect(isOwnStorageUrl(url('org-1/a.jpg'), 'club-photos', BASE)).toBe(true)
    expect(isOwnStorageUrl(url('org-1/a.jpg'), 'club-photos', BASE, 'org-1')).toBe(true)
    expect(isOwnStorageUrl(url('org-2/a.jpg'), 'club-photos', BASE, 'org-1')).toBe(false)
  })
  it('refuses another site, another bucket, a path that climbs and queries', () => {
    expect(isOwnStorageUrl('https://evil.test/a.jpg', 'club-photos', BASE)).toBe(false)
    expect(isOwnStorageUrl(url('org-1/a.jpg').replace('club-photos', 'other'), 'club-photos', BASE)).toBe(
      false,
    )
    expect(isOwnStorageUrl(url('org-1/../org-2/a.jpg'), 'club-photos', BASE, 'org-1')).toBe(false)
    expect(isOwnStorageUrl(url('org-1/a.jpg?x=1'), 'club-photos', BASE, 'org-1')).toBe(false)
  })
})
