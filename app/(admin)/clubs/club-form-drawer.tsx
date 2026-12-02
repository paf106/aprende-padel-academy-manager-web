'use client'

import { withoutError } from '@/lib/ui/field-errors'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ds/button'
import { Tabs, tabPanelProps } from '@/components/ds/tabs'
import { cn } from '@/lib/core/cn'
import {
  amenityIds,
  amenityLabels,
  weekdayLabels,
  weekdays,
  type Amenity,
  type TimeRange,
  type Weekday,
} from '@/lib/classes/opening-hours'
import { FormDrawer } from '@/components/crud/form-drawer'
import { ColorPicker } from '@/components/ds/color-picker'
import { Field, TextField } from '@/components/ds/field'
import { MoneyInput } from '@/components/ds/money-input'
import { ImageUpload } from '@/components/ds/image-upload'
import { uploadClubPhoto } from '@/lib/db/photos'
import { useToast } from '@/components/ds/toast'
import { clubSchema, emptyClubInput, type ClubInput } from '@/lib/classes/club-schema'
import { validate } from '@/lib/core/validation'
import type { Club } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'

/** How many fields with an error each tab has, so the person knows where to look. */
function errorCounts(errors: Record<string, string>) {
  const keys = Object.keys(errors)
  const info = keys.filter((k) => k.startsWith('openingHours') || k === 'amenities').length
  return { data: keys.length - info, info }
}

export function ClubFormDrawer({ club, onClose }: { club?: Club; onClose: () => void }) {
  const toast = useToast()
  const { actions } = useAppData()
  const [values, setValues] = useState<ClubInput>(
    club
      ? {
          name: club.name,
          address: club.address,
          city: club.city,
          postalCode: club.postalCode,
          courts: club.courts,
          courtPriceCents: club.courtPriceCents,
          color: club.color as ClubInput['color'],
          amenities: club.amenities,
          openingHours: club.openingHours,
          photo: club.photo,
          phone: club.phone,
          website: club.website,
          mapsUrl: club.mapsUrl,
        }
      : emptyClubInput,
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [tab, setTab] = useState('data')
  const set = <K extends keyof ClubInput>(key: K, value: ClubInput[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => withoutError(current, key))
  }

  const counts = errorCounts(errors)
  const withCount = (label: string, count: number) => (count > 0 ? `${label} (${count})` : label)

  const submit = () => {
    const result = validate(clubSchema, values)
    if (!result.ok) {
      setErrors(result.errors)
      // The first tab that has something to fix, not always the second one.
      setTab(errorCounts(result.errors).data > 0 ? 'data' : 'info')
      return
    }
    if (club) actions.updateClub(club.id, result.data)
    else actions.createClub(result.data)
    toast(club ? 'Sede actualizada.' : 'Sede creada.')
    onClose()
  }

  return (
    <FormDrawer
      open
      title={club ? 'Editar sede' : 'Nueva sede'}
      submitLabel={club ? 'Guardar cambios' : 'Crear sede'}
      onSubmit={submit}
      onClose={onClose}
    >
      <Tabs
        label="Secciones de la sede"
        panelId="club-panel"
        tabs={[
          { value: 'data', label: withCount('Datos', counts.data) },
          { value: 'info', label: withCount('Instalaciones y horario', counts.info) },
        ]}
        value={tab}
        onChange={setTab}
      />
      <div {...tabPanelProps('club-panel', tab)} className="grid gap-4">
        {tab === 'info' ? (
          <InfoTab values={values} errors={errors} set={set} />
        ) : (
          <>
            <Field label="Foto de la sede (opcional)">
              <ImageUpload
                value={values.photo}
                error={errors.photo}
                onChange={(photo) => set('photo', photo)}
                upload={async (dataUrl) => {
                  const result = await uploadClubPhoto(dataUrl)
                  if (!result.ok) throw new Error(result.error)
                  return result.url
                }}
              />
            </Field>
            <TextField
              id="club-name"
              label="Nombre"
              value={values.name}
              error={errors.name}
              onChange={(e) => set('name', e.target.value)}
            />
            <TextField
              id="club-address"
              label="Dirección"
              value={values.address}
              error={errors.address}
              onChange={(e) => set('address', e.target.value)}
            />
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
              <TextField
                id="club-city"
                label="Población"
                value={values.city}
                error={errors.city}
                onChange={(e) => set('city', e.target.value)}
              />
              <TextField
                id="club-postal"
                label="Código postal"
                inputMode="numeric"
                value={values.postalCode}
                error={errors.postalCode}
                onChange={(e) => set('postalCode', e.target.value)}
              />
            </div>
            <TextField
              id="club-courts"
              type="number"
              min={1}
              label="Número de pistas"
              value={values.courts}
              error={errors.courts}
              onChange={(e) => set('courts', Number(e.target.value))}
            />
            <TextField
              id="club-phone"
              type="tel"
              label="Teléfono (opcional)"
              placeholder="+34 600 000 000"
              value={values.phone}
              error={errors.phone}
              onChange={(e) => set('phone', e.target.value)}
            />
            <TextField
              id="club-website"
              type="url"
              label="Página web (opcional)"
              placeholder="https://www.mi-club.es"
              value={values.website}
              error={errors.website}
              onChange={(e) => set('website', e.target.value)}
            />
            <TextField
              id="club-maps"
              type="url"
              label="Enlace de Google Maps (opcional)"
              placeholder="https://maps.app.goo.gl/…"
              hint="Si lo dejas vacío, la app busca por la dirección."
              value={values.mapsUrl}
              error={errors.mapsUrl}
              onChange={(e) => set('mapsUrl', e.target.value)}
            />
            <Field
              label="Precio de la pista por hora (€)"
              hint="Se suma al precio de las clases particulares."
              error={errors.courtPriceCents}
            >
              <MoneyInput
                aria-label="Precio de la pista por hora"
                valueCents={values.courtPriceCents}
                onCommit={(cents) => set('courtPriceCents', cents ?? 0)}
              />
            </Field>
            <Field label="Color en el calendario">
              <ColorPicker
                label="Color en el calendario"
                value={values.color}
                onChange={(color) => set('color', color)}
              />
            </Field>
          </>
        )}
      </div>
    </FormDrawer>
  )
}

function InfoTab({
  values,
  errors,
  set,
}: {
  values: ClubInput
  errors: Record<string, string>
  set: <K extends keyof ClubInput>(key: K, value: ClubInput[K]) => void
}) {
  const toggle = (id: Amenity) =>
    set(
      'amenities',
      values.amenities.includes(id) ? values.amenities.filter((a) => a !== id) : [...values.amenities, id],
    )
  const setDay = (day: Weekday, ranges: TimeRange[]) =>
    set('openingHours', { ...values.openingHours, [day]: ranges })
  const patch = (day: Weekday, index: number, change: Partial<TimeRange>) =>
    setDay(
      day,
      (values.openingHours[day] ?? []).map((r, i) => (i === index ? { ...r, ...change } : r)),
    )
  const copyMonday = () => {
    const monday = values.openingHours.mon ?? []
    set('openingHours', Object.fromEntries(weekdays.map((d) => [d, monday.map((r) => ({ ...r }))])))
  }

  return (
    <>
      <Field label="Instalaciones" error={errors.amenities}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Instalaciones">
          {amenityIds.map((id) => {
            const on = values.amenities.includes(id)
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(id)}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm max-sm:min-h-11',
                  on
                    ? 'border-brand bg-brand-soft font-medium text-brand-strong'
                    : 'border-border bg-card hover:border-foreground/50',
                )}
              >
                {on ? <Check size={14} aria-hidden="true" /> : null}
                {amenityLabels[id]}
              </button>
            )
          })}
        </div>
      </Field>
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">Horario de apertura</span>
          <Button variant="secondary" onClick={copyMonday}>
            Copiar el lunes al resto
          </Button>
        </div>
        {errors.openingHours ? <p className="text-xs text-danger">{errors.openingHours}</p> : null}
        {weekdays.map((day) => {
          const ranges = values.openingHours[day] ?? []
          return (
            <div key={day} className="grid gap-2 rounded-xl border border-border p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="w-24 text-sm font-medium">{weekdayLabels[day]}</span>
                {ranges.length === 0 ? (
                  <span className="flex-1 text-sm text-muted-foreground">Cerrado</span>
                ) : (
                  <span className="flex-1" />
                )}
                {ranges.length === 0 ? (
                  <Button variant="ghost" onClick={() => setDay(day, [{ open: '09:00', close: '22:00' }])}>
                    Abrir
                  </Button>
                ) : (
                  <Button variant="ghost" onClick={() => setDay(day, [])}>
                    Marcar cerrado
                  </Button>
                )}
              </div>
              {ranges.map((range, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="time"
                    aria-label={`${weekdayLabels[day]}: apertura del tramo ${index + 1}`}
                    value={range.open}
                    onChange={(e) => patch(day, index, { open: e.target.value })}
                    className="min-h-10 rounded-xl border border-input bg-card px-3 text-base sm:text-sm"
                  />
                  <span aria-hidden="true">–</span>
                  <input
                    type="time"
                    aria-label={`${weekdayLabels[day]}: cierre del tramo ${index + 1}`}
                    value={range.close}
                    onChange={(e) => patch(day, index, { close: e.target.value })}
                    className="min-h-10 rounded-xl border border-input bg-card px-3 text-base sm:text-sm"
                  />
                  {index === 1 ? (
                    <Button
                      variant="ghost"
                      aria-label={`Quitar el segundo tramo del ${weekdayLabels[day].toLowerCase()}`}
                      onClick={() => setDay(day, ranges.slice(0, 1))}
                    >
                      Quitar
                    </Button>
                  ) : null}
                </div>
              ))}
              {ranges.length === 1 ? (
                <Button
                  variant="ghost"
                  className="w-fit"
                  onClick={() => setDay(day, [...ranges, { open: '17:00', close: '22:00' }])}
                >
                  Añadir segundo tramo
                </Button>
              ) : null}
            </div>
          )
        })}
      </div>
    </>
  )
}
