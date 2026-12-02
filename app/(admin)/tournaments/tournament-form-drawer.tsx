'use client'

import { withoutError } from '@/lib/ui/field-errors'
import { Notice } from '@/components/ds/notice'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FormDrawer } from '@/components/crud/form-drawer'
import { Field, SelectField, TextField } from '@/components/ds/field'
import { ImageUpload } from '@/components/ds/image-upload'
import { MoneyInput } from '@/components/ds/money-input'
import { useToast } from '@/components/ds/toast'
import { useAppData } from '@/lib/data/provider'
import {
  createTournamentAction,
  updateTournamentAction,
  uploadTournamentPoster,
} from '@/lib/tournaments/actions'
import { defaultDeadline } from '@/lib/tournaments/rules'
import {
  RULES_MAX,
  emptyTournamentInput,
  tournamentSchema,
  type TournamentInput,
} from '@/lib/tournaments/schema'
import {
  formatLabels,
  kindLabels,
  tournamentFormats,
  tournamentKinds,
  type TournamentKind,
  type TournamentWithEntries,
} from '@/lib/tournaments/types'
import { inputOf } from '@/lib/tournaments/input'
import { validate } from '@/lib/core/validation'

const kindOptions = tournamentKinds.map((k) => ({ value: k, label: kindLabels[k] }))
const formatOptions = tournamentFormats.map((f) => ({ value: f, label: formatLabels[f] }))

/** Americanos are played one by one; the rest usually by pairs. */
const defaultFormat = (kind: TournamentKind) => (kind === 'americano' ? 'individual' : 'pairs')

export function TournamentFormDrawer({
  tournament,
  onClose,
  onSaved,
}: {
  tournament?: TournamentWithEntries
  onClose: () => void
  onSaved?: (id: string) => void
}) {
  const toast = useToast()
  const router = useRouter()
  const { activeClubs } = useAppData()
  const [values, setValues] = useState<TournamentInput>(
    tournament
      ? inputOf(tournament)
      : { ...emptyTournamentInput, clubId: activeClubs[0]?.id ?? '', date: '', deadlineDate: '' },
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deadlineEdited, setDeadlineEdited] = useState(Boolean(tournament))
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof TournamentInput>(key: K, value: TournamentInput[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => withoutError(current, key))
  }

  const changeDate = (date: string) =>
    setValues((current) => ({
      ...current,
      date,
      ...(deadlineEdited || !date ? {} : defaultDeadline(date)),
    }))

  const submit = async () => {
    const checked = validate(tournamentSchema, values)
    if (!checked.ok) return setErrors(checked.errors)
    setErrors({})
    setBusy(true)
    let result
    try {
      result = tournament
        ? await updateTournamentAction(tournament.id, checked.data)
        : await createTournamentAction(checked.data)
    } finally {
      setBusy(false)
    }
    if (!result.ok) {
      setErrors(result.errors ?? { _: result.error })
      return
    }
    toast(tournament ? 'Torneo actualizado.' : 'Torneo creado.')
    router.refresh()
    if (tournament) onClose()
    else onSaved?.((result.data as { id: string }).id)
  }

  const league = values.kind === 'league'
  return (
    <FormDrawer
      open
      title={tournament ? 'Editar torneo' : 'Nuevo torneo'}
      submitLabel={busy ? 'Guardando…' : tournament ? 'Guardar cambios' : 'Crear torneo'}
      onSubmit={submit}
      onClose={onClose}
    >
      {errors._ ? <Notice tone="error">{errors._}</Notice> : null}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <SelectField
          label="Tipo"
          value={values.kind}
          options={kindOptions}
          error={errors.kind}
          onChange={(kind) =>
            setValues((v) => ({
              ...v,
              kind: kind as TournamentKind,
              format: tournament ? v.format : defaultFormat(kind as TournamentKind),
              endDate: kind === 'league' ? v.endDate : null,
            }))
          }
        />
        <SelectField
          label="Participan"
          value={values.format}
          options={formatOptions}
          error={errors.format}
          onChange={(format) => set('format', format as TournamentInput['format'])}
        />
      </div>
      <TextField
        id="tournament-title"
        label="Título"
        placeholder="Pozo de Navidad"
        value={values.title}
        error={errors.title}
        onChange={(e) => set('title', e.target.value)}
      />
      <SelectField
        label="Sede"
        value={values.clubId}
        options={activeClubs.map((c) => ({ value: c.id, label: c.name }))}
        error={errors.clubId}
        onChange={(clubId) => set('clubId', clubId)}
      />
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3">
        <TextField
          id="tournament-date"
          type="date"
          label={league ? 'Empieza' : 'Día'}
          value={values.date}
          error={errors.date}
          onChange={(e) => changeDate(e.target.value)}
        />
        <TextField
          id="tournament-time"
          type="time"
          label="Hora"
          value={values.startTime}
          error={errors.startTime}
          onChange={(e) => set('startTime', e.target.value)}
        />
        {league ? (
          <TextField
            id="tournament-end"
            type="date"
            label="Termina"
            value={values.endDate ?? ''}
            error={errors.endDate}
            onChange={(e) => set('endDate', e.target.value || null)}
            className="col-span-2 sm:col-span-1"
          />
        ) : null}
      </div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <TextField
          id="tournament-deadline-date"
          type="date"
          label="Fin de inscripción: día"
          value={values.deadlineDate}
          error={errors.deadlineDate}
          hint="Hasta entonces cada uno puede apuntarse y borrarse desde la app."
          onChange={(e) => {
            setDeadlineEdited(true)
            set('deadlineDate', e.target.value)
          }}
        />
        <TextField
          id="tournament-deadline-time"
          type="time"
          label="Hora"
          value={values.deadlineTime}
          error={errors.deadlineTime}
          onChange={(e) => {
            setDeadlineEdited(true)
            set('deadlineTime', e.target.value)
          }}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
        <Field label="Precio (€)" error={errors.priceCents} hint="Informativo: se paga en la sede.">
          <MoneyInput
            aria-label="Precio"
            valueCents={values.priceCents}
            onCommit={(cents) => set('priceCents', cents ?? 0)}
          />
        </Field>
        <TextField
          id="tournament-min"
          type="number"
          min={0}
          label="Mínimo"
          value={String(values.minParticipants)}
          error={errors.minParticipants}
          onChange={(e) => set('minParticipants', Number(e.target.value))}
        />
        <TextField
          id="tournament-max"
          type="number"
          min={1}
          label="Máximo"
          value={String(values.maxParticipants)}
          error={errors.maxParticipants}
          onChange={(e) => set('maxParticipants', Number(e.target.value))}
        />
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        Mínimo y máximo cuentan personas: en parejas, cada pareja son 2.
      </p>
      <Field label="Reglas" error={errors.rules}>
        <textarea
          aria-label="Reglas"
          value={values.rules}
          maxLength={RULES_MAX}
          rows={5}
          placeholder="Formato de juego, puntuación, qué incluye la inscripción…"
          onChange={(e) => set('rules', e.target.value)}
          className="min-h-28 w-full resize-y rounded-xl border border-input bg-card px-3 py-2.5 text-sm placeholder:text-muted-foreground hover:border-foreground/50"
        />
      </Field>
      <Field label="Cartel (opcional)">
        <ImageUpload
          value={values.poster}
          error={errors.poster}
          onChange={(poster) => set('poster', poster)}
          upload={async (dataUrl) => {
            const result = await uploadTournamentPoster(dataUrl)
            if (!result.ok) throw new Error(result.error)
            return result.url
          }}
        />
      </Field>
    </FormDrawer>
  )
}
