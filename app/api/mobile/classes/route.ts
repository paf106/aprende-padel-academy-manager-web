import { errorResponse, handle, json, today } from '@/lib/mobile/http'
import { rangeFrom } from '@/lib/mobile/schemas'
import { studentClasses, teacherClasses } from '@/lib/mobile/views'

export const GET = (request: Request) =>
  handle(request, async ({ principal, data }) => {
    const range = rangeFrom(new URL(request.url).searchParams, today())
    if (!range) return errorResponse(400, 'El rango de fechas no es válido.')
    return json(
      principal.role === 'teacher'
        ? teacherClasses(data, principal, range)
        : studentClasses(data, principal, range),
    )
  })
