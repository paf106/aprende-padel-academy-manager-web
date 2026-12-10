'use client'

import { InfoTab } from './club-info-tab'
import { useFormValues } from '@/lib/ui/use-form-values'
import { useDeferredValue, useState } from 'react'
import { Tabs, tabPanelProps } from '@/components/ds/tabs'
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
  const { values, errors, setErrors, set } = useFormValues<ClubInput>(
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
  const [tab, setTab] = useState('data')
  const shownTab = useDeferredValue(tab)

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
      <div key={shownTab} {...tabPanelProps('club-panel', shownTab)} className="grid gap-4">
        {shownTab === 'info' ? (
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
