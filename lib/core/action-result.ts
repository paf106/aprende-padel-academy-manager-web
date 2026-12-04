/** What a server action answers: the data, or a message for the person (and, for forms, a message by field). */
export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string; /** Messages by form field. */ errors?: Record<string, string> }
