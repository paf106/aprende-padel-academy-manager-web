/**
 * Writes one value of the screen's state into the address bar without navigating, so a reload, the back button or a
 * shared link keep it. An empty value removes the parameter.
 */
export function rememberInUrl(key: string, value: string | null | undefined) {
  const url = new URL(window.location.href)
  if (value) url.searchParams.set(key, value)
  else url.searchParams.delete(key)
  window.history.replaceState(null, '', url)
}

/** Reads a parameter that must be one of a few known values; anything else is ignored. */
export const oneOf = <T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined =>
  allowed.includes(value as T) ? (value as T) : undefined
