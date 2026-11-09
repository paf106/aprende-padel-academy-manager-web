import { errorResponse, handle, json } from '@/lib/mobile/http'
import { studentClassById, teacherClassById } from '@/lib/mobile/views'

export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  handle(request, async ({ principal, data }) => {
    const { id } = await params
    const found =
      principal.role === 'teacher'
        ? teacherClassById(data, principal, id)
        : studentClassById(data, principal, id)
    return found ? json(found) : errorResponse(404, 'No encontramos la clase.')
  })
