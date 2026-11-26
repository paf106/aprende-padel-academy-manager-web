/** Reads a parameter that must be one of a few known values; anything else is ignored. */
export const oneOf = <T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined =>
  allowed.includes(value as T) ? (value as T) : undefined
