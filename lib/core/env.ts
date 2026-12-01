/** A required environment variable: it fails loudly at the first use instead of sending "undefined" somewhere. */
export function requireEnv(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing environment variable ${name}`)
  return value
}
