import { setAttendance } from '@/lib/mobile/actions'
import { errorResponse, handle, respondWith } from '@/lib/mobile/http'
import { attendanceBody } from '@/lib/mobile/schemas'
import { teacherClassById } from '@/lib/mobile/views'

/** A teacher marks one student, or everybody when no student is given, as present or absent. */
export const PUT = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  handle(request, async ({ principal, data }) => {
    if (principal.role !== 'teacher') return errorResponse(403, 'Solo los profesores pueden pasar lista.')
    const body = attendanceBody.safeParse(await request.json().catch(() => null))
    if (!body.success) return errorResponse(400, 'Los datos no son válidos.')
    const { id } = await params
    return respondWith(
      principal,
      data,
      setAttendance(data, principal, { sessionId: id, ...body.data }),
      (after) => teacherClassById(after, principal, id),
    )
  })
