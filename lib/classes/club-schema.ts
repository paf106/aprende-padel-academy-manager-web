import { z } from 'zod'
import { amenitiesSchema, openingHoursSchema } from '@/lib/classes/opening-hours'

export const clubColors = ['brand', 'info', 'warning', 'danger'] as const
export type ClubColor = (typeof clubColors)[number]

export const clubSchema = z.object({
  name: z.string().trim().min(1, 'Indica el nombre de la sede'),
  address: z.string().trim().min(1, 'Indica la dirección'),
  city: z.string().trim().min(1, 'Indica la población'),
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
  photo: z
    .string()
    .refine(
      (value) =>
        value === '' ||
        value.startsWith('data:image/') ||
        value.includes('/storage/v1/object/public/club-photos/'),
      'La foto no es válida',
    ),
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
