import { createHmac, timingSafeEqual } from 'node:crypto'
import { requireEnv } from '@/lib/core/env'

const WINDOW_MS = 3 * 60_000

const sign = (subject: string, minute: number) =>
  createHmac('sha256', requireEnv('SUPABASE_SECRET_KEY')).update(`${subject}.${minute}`).digest('base64url')

/**
 * A token that only the server can make, for the address `/login?error=unauthorized&r=…`: it says "this user's role
 * was just checked and is gone". Without it any site could link to that address and sign people out.
 */
export function signRevocation(subject: string, now = Date.now()) {
  const minute = Math.floor(now / 60_000)
  return `${minute}.${sign(subject, minute)}`
}

export function verifyRevocation(subject: string, token: string | null, now = Date.now()) {
  const [minuteText, signature] = (token ?? '').split('.')
  const minute = Number(minuteText)
  if (
    !signature ||
    !Number.isInteger(minute) ||
    now - minute * 60_000 > WINDOW_MS ||
    minute * 60_000 > now + 60_000
  ) {
    return false
  }
  const expected = Buffer.from(sign(subject, minute))
  const given = Buffer.from(signature)
  return expected.length === given.length && timingSafeEqual(expected, given)
}
