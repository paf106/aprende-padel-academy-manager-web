import { setStatus } from '@/lib/mobile/actions'
import { errorResponse, handle, respondWith, today } from '@/lib/mobile/http'
import { statusBody } from '@/lib/mobile/schemas'
import { teacherClassById } from '@/lib/mobile/views'

/** A teacher finishes, cancels (with a reason, also days before) or reopens one of their classes. */
export const POST = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  handle(request, async ({ principal, data }) => {
    if (principal.role !== 'teacher')
      return errorResponse(403, 'Solo los profesores pueden cambiar el estado.')
    const body = statusBody.safeParse(await request.json().catch(() => null))
    if (!body.success) return errorResponse(400, 'Los datos no son válidos.')
    const { id } = await params
    return respondWith(principal, data, setStatus(data, principal, id, body.data, today()), (after) =>
      teacherClassById(after, principal, id),
    )
  })
