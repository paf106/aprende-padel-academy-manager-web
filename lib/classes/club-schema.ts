import { z } from 'zod'
import { isOwnStorageUrl } from '@/lib/core/image'
import { amenitiesSchema, openingHoursSchema } from '@/lib/classes/opening-hours'

/** Warning and danger are kept for clubs that already use them: they mean "problem" elsewhere, so they are no longer offered. */
const clubColors = ['brand', 'info', 'teal', 'indigo', 'pink', 'slate', 'warning', 'danger'] as const
export type ClubColor = (typeof clubColors)[number]
export const offeredClubColors = ['brand', 'info', 'teal', 'indigo', 'pink', 'slate'] as const

const MAX_INLINE_PHOTO = 1_000_000

/** An empty photo, a small image still in the form, or a file of our own storage (never another site). */
/** The panel always uploads a photo before saving the venue: what is stored is empty or a file of the academy's storage. */
export function isUploadedClubPhoto(value: string, organizationId: string) {
  return value === '' || isOwnStorageUrl(value, 'club-photos', undefined, organizationId)
}

function isClubPhoto(value: string) {
  if (value === '') return true
  if (value.startsWith('data:image/')) return value.length <= MAX_INLINE_PHOTO
  return isOwnStorageUrl(value, 'club-photos')
}

export const clubSchema = z.object({
  name: z.string().trim().min(1, 'Indica el nombre de la sede').max(120, 'Máximo 120 caracteres'),
  address: z.string().trim().min(1, 'Indica la dirección').max(200, 'Máximo 200 caracteres'),
  city: z.string().trim().min(1, 'Indica la población').max(100, 'Máximo 100 caracteres'),
  postalCode: z
    .string()
    .trim()
    .regex(/^(\d{5})?$/, 'El código postal tiene 5 dígitos'),
  courts: z
    .number()
    .int('Indica un número entero')
    .min(1, 'Debe haber al menos 1 pista')
    .max(50, 'Demasiadas pistas'),
  courtPriceCents: z.number().int().min(0, 'El precio no puede ser negativo'),
  color: z.enum(clubColors),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[\d ]{6,20})?$/, 'El teléfono no es válido'),
  website: z
    .string()
    .trim()
    .regex(/^(https:\/\/[^\s]+)?$/, 'La web debe empezar por https://'),
  mapsUrl: z
    .string()
    .trim()
    .regex(/^(https:\/\/[^\s]+)?$/, 'El enlace debe empezar por https://')
    .refine(
      (value) =>
        value === '' ||
        /^https:\/\/((www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/.test(
          value,
        ),
      'Pega un enlace de Google Maps',
    ),
  amenities: amenitiesSchema,
  openingHours: openingHoursSchema,
  photo: z.string().refine(isClubPhoto, 'La foto no es válida'),
})

export type ClubInput = z.infer<typeof clubSchema>

export const emptyClubInput: ClubInput = {
  name: '',
  address: '',
  city: '',
  postalCode: '',
  courts: 1,
  courtPriceCents: 0,
  color: 'brand',
  phone: '',
  website: '',
  mapsUrl: '',
  amenities: [],
  openingHours: {},
  photo: '',
}
