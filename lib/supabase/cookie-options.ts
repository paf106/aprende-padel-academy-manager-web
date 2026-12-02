/** The cookies of the session: not readable by scripts, not sent to other sites. Shared by the proxy and the server client. */
export const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
}
