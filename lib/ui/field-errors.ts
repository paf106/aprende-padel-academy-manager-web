/** The errors of a form without the one of the field that was just edited: it no longer describes what is there. */
export function withoutError(errors: Record<string, string>, key: string) {
  if (!(key in errors)) return errors
  const { [key]: _edited, ...rest } = errors
  return rest
}
