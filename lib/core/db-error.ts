/** Wraps a database error so it is a real Error: it has a stack, and the original (with its code) stays as the cause. */
export function dbError(context: string, error: unknown) {
  const message = error instanceof Error ? error.message : (error as { message?: string } | null)?.message
  return new Error(`${context}: ${message ?? 'unknown error'}`, { cause: error })
}
