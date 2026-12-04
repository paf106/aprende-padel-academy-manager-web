'use client'

import Link from 'next/link'
import { useActionState, useEffect, useSyncExternalStore } from 'react'
import { resetPassword } from '@/app/reset-password/actions'
import { Button } from '@/components/ds/button'
import { Card } from '@/components/ds/card'
import { FormMessage } from '@/components/ds/form-message'
import { Input, Label } from '@/components/ds/input'
import { PASSWORD_HINT } from '@/lib/core/password'

/**
 * The email link brings the one-time token after the "#", which only the browser sees. It is read as soon as the page
 * is there (and again if another link is opened in the same tab) and removed from the address, so it does not stay in
 * the history or in a screenshot. `null` means "not read yet".
 */
let token: string | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

function readAddress() {
  const params = new URLSearchParams(window.location.hash.slice(1))
  const found = params.get('type') === 'recovery' ? (params.get('access_token') ?? '') : ''
  if (found) token = found
  else if (token === null) token = ''
  if (window.location.hash) window.history.replaceState(null, '', window.location.pathname)
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  readAddress()
  notify()
  const onHash = () => {
    readAddress()
    notify()
  }
  window.addEventListener('hashchange', onHash)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('hashchange', onHash)
  }
}

/** The token is single-use: once the password is changed it is forgotten, so Back does not offer the form again. */
function forgetToken() {
  token = ''
  notify()
}

export function ResetForm() {
  const currentToken = useSyncExternalStore(
    subscribe,
    () => token,
    () => null,
  )
  const [state, action, pending] = useActionState(resetPassword, null)
  const done = state?.done
  useEffect(() => {
    if (done) forgetToken()
  }, [done])

  return (
    <Card className="w-full max-w-[420px] p-7 sm:p-9">
      <h1 className="text-balance text-2xl font-semibold tracking-tight">Nueva contraseña</h1>
      {currentToken === null ? null : state?.done ? (
        <div className="mt-4 grid gap-4">
          <FormMessage tone="success">
            Contraseña cambiada. Ya puedes entrar con la nueva, en el panel o en la app.
          </FormMessage>
          <Link href="/login" className="text-center text-sm underline underline-offset-4">
            Ir a entrar
          </Link>
        </div>
      ) : currentToken === '' ? (
        <div className="mt-4 grid gap-4">
          <FormMessage>Este enlace no es válido o ha caducado. Pide uno nuevo.</FormMessage>
          <Link href="/forgot-password" className="text-center text-sm underline underline-offset-4">
            Pedir otro enlace
          </Link>
        </div>
      ) : (
        <form action={action} className="mt-4 grid gap-4">
          <input type="hidden" name="token" value={currentToken} />
          <div>
            <Label htmlFor="password">Contraseña nueva</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={10}
              aria-describedby="password-hint"
              required
            />
            <p id="password-hint" className="mt-1.5 text-xs text-muted-foreground">
              {PASSWORD_HINT}
            </p>
          </div>
          <div>
            <Label htmlFor="confirm">Repite la contraseña</Label>
            <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
          </div>
          {state?.error ? <FormMessage>{state.error}</FormMessage> : null}
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? 'Guardando…' : 'Cambiar contraseña'}
          </Button>
        </form>
      )}
    </Card>
  )
}
