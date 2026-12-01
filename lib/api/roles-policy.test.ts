import { describe, expect, it } from 'vitest'
import { routes } from '@/lib/api/v1'

const label = (route: (typeof routes)[number]) => `${route.spec.method} ${route.spec.path}`

describe('who can use which endpoint', () => {
  it('students can only change their own profile and their tournament sign-ups, nothing else', () => {
    const writes = routes
      .filter((r) => r.spec.method !== 'GET' && r.spec.roles.includes('student'))
      .map(label)
      .sort()
    expect(writes).toEqual([
      'DELETE /tournaments/{id}/players/{playerId}',
      'PATCH /me',
      'POST /tournaments/{id}/entries',
    ])
  })

  it('only admins and teachers mark attendance, cancel classes or register payments', () => {
    const staff = [
      '/classes/{id}',
      '/classes/{id}/attendance',
      '/classes/{id}/attendance/{studentId}',
      '/payments',
    ]
    for (const route of routes.filter((r) => r.spec.method !== 'GET' && staff.includes(r.spec.path))) {
      expect(route.spec.roles, label(route)).not.toContain('student')
    }
  })

  it('every endpoint names at least one role', () => {
    for (const route of routes) expect(route.spec.roles.length, label(route)).toBeGreaterThan(0)
  })
})
