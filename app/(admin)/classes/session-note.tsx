'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ds/button'
import { FormMessage } from '@/components/ds/form-message'
import { Skeleton } from '@/components/ds/skeleton'
import { useToast } from '@/components/ds/toast'
import { saveSessionNote } from '@/lib/db/notes'
import { fetchSessionNote } from '@/lib/db/notes-client'
import { ORG_TIME_ZONE } from '@/lib/core/dates'

const MAX = 1000

const when = (iso: string) =>
  new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: ORG_TIME_ZONE,
  }).format(new Date(iso))

/** Internal note of a class: what was worked on and comments. It is read and edited right here, in the class detail. */
export function SessionNote({
  sessionId,
  onDirtyChange,
}: {
  sessionId: string
  onDirtyChange: (dirty: boolean) => void
}) {
  const toast = useToast()
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready' }
  >({ status: 'loading' })
  const [saved, setSaved] = useState<{ body: string; updatedAt: string; updatedBy: string | null } | null>(
    null,
  )
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [changed, setChanged] = useState(false)

  async function load() {
    setState({ status: 'loading' })
    const result = await fetchSessionNote(sessionId)
    if (!result.ok) return setState({ status: 'error', message: result.error })
    setSaved(result.note)
    setText(result.note?.body ?? '')
    setError('')
    setChanged(false)
    setState({ status: 'ready' })
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the note of the class when it opens
    void load()
    return () => onDirtyChange(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  const dirty = state.status === 'ready' && text.trim() !== (saved?.body ?? '')
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  async function save() {
    setBusy(true)
    setError('')
    let result
    try {
      result = await saveSessionNote(sessionId, text, saved?.updatedAt ?? null)
    } catch (error) {
      console.error('save note failed', error)
      return setError('No se pudo guardar la nota. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
    if (!result.ok) {
      setChanged(Boolean(result.changed))
      return setError(result.error)
    }
    setSaved(result.note)
    setText(result.note?.body ?? '')
    toast(result.note ? 'Nota guardada.' : 'Nota borrada.')
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 id="session-note-title" className="text-sm font-semibold">
          Notas de la clase
        </h3>
        <span className="text-xs tabular-nums text-muted-foreground">
          {text.length}/{MAX}
        </span>
      </div>
      {state.status === 'loading' ? <Skeleton className="h-28" /> : null}
      {state.status === 'error' ? (
        <div className="grid justify-items-start gap-2">
          <FormMessage tone="error">{state.message}</FormMessage>
          <Button size="sm" variant="secondary" onClick={load}>
            Reintentar
          </Button>
        </div>
      ) : null}
      {state.status === 'ready' ? (
        <div className="grid gap-2">
          <textarea
            aria-labelledby="session-note-title"
            value={text}
            maxLength={MAX}
            rows={4}
            placeholder="Qué se ha trabajado, ejercicios, comentarios…"
            onChange={(event) => setText(event.target.value)}
            className="min-h-28 w-full resize-y rounded-xl border border-input bg-card px-3 py-2.5 text-base sm:text-sm placeholder:text-muted-foreground hover:border-foreground/50"
          />
          {error ? (
            <div className="grid justify-items-start gap-2">
              <FormMessage tone="error">{error}</FormMessage>
              {changed ? (
                <Button size="sm" variant="secondary" onClick={load}>
                  Cargar la última versión
                </Button>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {saved
                ? `Última edición: ${saved.updatedBy ?? 'alguien'} · ${when(saved.updatedAt)}`
                : 'Solo la ven profesores y administradores.'}
            </p>
            <Button size="sm" onClick={save} disabled={!dirty || busy}>
              {busy ? 'Guardando…' : 'Guardar nota'}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
