'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { forgotPassword } from '@/app/forgot-password/actions'
import { Button } from '@/components/ds/button'
import { Card } from '@/components/ds/card'
import { FormMessage } from '@/components/ds/form-message'
import { Input, Label } from '@/components/ds/input'

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPassword, null)
  const [email, setEmail] = useState('')

  return (
    <Card className="w-full max-w-[420px] p-7 sm:p-9">
      <form action={action} className="grid gap-4">
        <div>
          <h1 className="text-balance text-2xl font-semibold tracking-tight">Recuperar contraseña</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Te enviaremos un enlace para elegir una contraseña nueva.
          </p>
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(state?.error)}
            required
          />
        </div>
        {state?.error ? <FormMessage>{state.error}</FormMessage> : null}
        {state?.sent ? <FormMessage tone="success">{state.sent}</FormMessage> : null}
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? 'Enviando…' : 'Enviar enlace'}
        </Button>
        <Link
          href="/login"
          className="text-center text-sm text-muted-foreground underline underline-offset-4"
        >
          Volver a entrar
        </Link>
      </form>
    </Card>
  )
}
