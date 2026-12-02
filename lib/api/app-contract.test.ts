import { describe, expect, it } from 'vitest'
import { buildOpenApi } from '@/lib/api/openapi'
import { routes } from '@/lib/api/v1'
import { classCard, studentClass, teacherClass } from '@/lib/api/v1/schemas'
import { tournament } from '@/lib/api/v1/tournaments-shared'

/**
 * The fields the mobile app reads (src/lib/types.ts there). If one of these is renamed or dropped from the API, the
 * app breaks without any error here, so this list is the contract: change it together with the app.
 */
const fieldsOf = (schema: { shape: Record<string, unknown> }) => Object.keys(schema.shape)

describe('contract with the mobile app', () => {
  it('class cards', () => {
    expect(fieldsOf(classCard)).toEqual(
      expect.arrayContaining([
        'id',
        'date',
        'start',
        'duration',
        'status',
        'cancelReason',
        'kind',
        'title',
        'level',
        'club',
        'clubId',
        'teacher',
        'teacherId',
      ]),
    )
  })
  it('the class of a teacher lists students and the one of a student lists their own and classmates', () => {
    expect(fieldsOf(teacherClass)).toContain('students')
    expect(fieldsOf(studentClass)).toEqual(expect.arrayContaining(['mine', 'classmates']))
  })
  it('tournaments', () => {
    expect(fieldsOf(tournament)).toEqual(
      expect.arrayContaining([
        'id',
        'title',
        'kind',
        'format',
        'clubId',
        'club',
        'date',
        'startTime',
        'endDate',
        'deadlineDate',
        'deadlineTime',
        'registrationOpen',
        'priceCents',
        'currency',
        'minParticipants',
        'maxParticipants',
        'confirmedCount',
        'waitlistCount',
        'spotsLeft',
        'missingForMinimum',
        'poster',
        'rules',
        'status',
        'cancelReason',
        'mine',
      ]),
    )
  })

  it('every endpoint the app calls exists, with the method it uses', () => {
    const { paths } = buildOpenApi(routes) as { paths: Record<string, Record<string, unknown>> }
    const used: [string, string][] = [
      ['get', '/me'],
      ['get', '/me/stats'],
      ['get', '/classes'],
      ['get', '/classes/{id}'],
      ['patch', '/classes/{id}'],
      ['patch', '/classes/{id}/attendance'],
      ['put', '/classes/{id}/attendance/{studentId}'],
      ['get', '/clubs'],
      ['get', '/clubs/{id}'],
      ['get', '/payments'],
      ['post', '/payments'],
      ['get', '/payment-methods'],
      ['get', '/tournaments'],
      ['get', '/tournaments/{id}'],
      ['get', '/tournaments/{id}/entries'],
      ['post', '/tournaments/{id}/entries'],
      ['delete', '/tournaments/{id}/players/{playerId}'],
      ['get', '/students/search'],
      ['patch', '/me'],
      ['get', '/settlements'],
      ['get', '/payment-groups'],
      ['get', '/accounts/{accountId}/charges/{month}'],
      ['get', '/classes/{id}/note'],
      ['put', '/classes/{id}/note'],
    ]
    const missing = used.filter(([method, path]) => !paths[path]?.[method]).map(([m, p]) => m + ' ' + p)
    expect(missing).toEqual([])
  })
})
