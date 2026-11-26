'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Drawer } from '@/components/ds/drawer'
import { Button } from '@/components/ds/button'
import { Dropdown } from '@/components/ds/dropdown'
import { Field, TextField } from '@/components/ds/field'
import { FormMessage } from '@/components/ds/form-message'
import { Tabs } from '@/components/ds/tabs'
import { useToast } from '@/components/ds/toast'
import { fullName } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import { addEntryAction } from '@/lib/tournaments/actions'
import type { TournamentWithEntries } from '@/lib/tournaments/types'

type Picked = { mode: 'student' | 'guest'; studentId: string; name: string; phone: string }
const blank = (): Picked => ({ mode: 'student', studentId: '', name: '', phone: '' })

const modes = [
  { value: 'student', label: 'Alumno' },
  { value: 'guest', label: 'Persona de fuera' },
]

/** Signs up a student or somebody from outside; in events for pairs, with a partner if they have one. */
export function AddParticipantDrawer({
  tournament,
  onClose,
}: {
  tournament: TournamentWithEntries
  onClose: () => void
}) {
  const toast = useToast()
  const router = useRouter()
  const { students } = useAppData()
  const [players, setPlayers] = useState<Picked[]>([blank()])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pairs = tournament.format === 'pairs'

  const enrolled = new Set(tournament.entries.flatMap((e) => e.players.flatMap((p) => p.studentId ?? [])))
  const optionsFor = (index: number) =>
    students
      .filter(
        (s) =>
          s.active && !enrolled.has(s.id) && !players.some((p, i) => i !== index && p.studentId === s.id),
      )
      .map((s) => ({ value: s.id, label: fullName(s) }))

  const patch = (index: number, change: Partial<Picked>) =>
    setPlayers((current) => current.map((p, i) => (i === index ? { ...p, ...change } : p)))

  const ready = players.every((p) => (p.mode === 'student' ? Boolean(p.studentId) : p.name.trim().length > 0))

  async function submit() {
    setBusy(true)
    setError('')
    let result
    try {
      result = await addEntryAction(
        tournament.id,
        players.map((p) =>
          p.mode === 'student'
            ? { studentId: p.studentId }
            : { guestName: p.name.trim(), guestPhone: p.phone.trim() || undefined },
        ),
      )
    } catch (error) {
      console.error('add participant failed', error)
      return setError('No se pudo añadir al participante. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
    if (!result.ok) return setError(result.error)
    toast(
      result.data.status === 'waitlist'
        ? 'Apuntado en la lista de espera: no quedan plazas.'
        : 'Participante añadido.',
    )
    router.refresh()
    onClose()
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title="Añadir participante"
      description={pairs ? 'Un jugador solo, o una pareja si ya la tienen.' : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={!ready || busy}>
            {busy ? 'Añadiendo…' : 'Añadir'}
          </Button>
        </>
      }
    >
      <div className="grid gap-6">
        {players.map((player, index) => (
          <fieldset key={index} className="grid gap-3 rounded-card border border-border p-4">
            <legend className="px-1 text-sm font-semibold">
              {index === 0 ? (pairs ? 'Jugador' : 'Participante') : 'Compañero'}
            </legend>
            <Tabs
              label={`Tipo de ${index === 0 ? 'participante' : 'compañero'}`}
              tabs={modes}
              value={player.mode}
              onChange={(mode) =>
                patch(index, { mode: mode as Picked['mode'], studentId: '', name: '', phone: '' })
              }
            />
            {player.mode === 'student' ? (
              <Field label="Alumno">
                <Dropdown
                  aria-label="Alumno"
                  searchable
                  placeholder="Elige un alumno"
                  value={player.studentId}
                  onChange={(studentId) => patch(index, { studentId })}
                  options={optionsFor(index)}
                />
              </Field>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  id={`guest-name-${index}`}
                  label="Nombre"
                  value={player.name}
                  onChange={(e) => patch(index, { name: e.target.value })}
                />
                <TextField
                  id={`guest-phone-${index}`}
                  label="Teléfono (opcional)"
                  type="tel"
                  value={player.phone}
                  onChange={(e) => patch(index, { phone: e.target.value })}
                />
              </div>
            )}
          </fieldset>
        ))}
        {pairs ? (
          players.length === 1 ? (
            <Button variant="secondary" className="w-fit" onClick={() => setPlayers((c) => [...c, blank()])}>
              Añadir compañero
            </Button>
          ) : (
            <Button variant="ghost" className="w-fit" onClick={() => setPlayers((c) => c.slice(0, 1))}>
              Quitar compañero
            </Button>
          )
        ) : null}
        {error ? <FormMessage>{error}</FormMessage> : null}
      </div>
    </Drawer>
  )
}
