import { updateContactPhone } from '@/lib/mobile/actions'
import { errorResponse, handle, json, respondWith } from '@/lib/mobile/http'
import { phoneBody } from '@/lib/mobile/schemas'
import { profileOf } from '@/lib/mobile/views'

export const GET = (request: Request) =>
  handle(request, async ({ principal, data }) => json(profileOf(data, principal)))

/** A student changes their contact phone. The email cannot be changed from the app. */
export const PATCH = (request: Request) =>
  handle(request, async ({ principal, data }) => {
    if (principal.role !== 'student') return errorResponse(403, 'Solo los alumnos pueden cambiar este dato.')
    const body = phoneBody.safeParse(await request.json().catch(() => null))
    if (!body.success) return errorResponse(400, 'El teléfono no es válido.')
    return respondWith(principal, data, updateContactPhone(data, principal, body.data.phone), (after) =>
      profileOf(after, principal),
    )
  })
