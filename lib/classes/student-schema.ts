import { z } from 'zod'
import { localTodayInTimeZone } from '@/lib/core/dates'
import { studentCategories, studentGenders, studentLevels } from '@/lib/core/types'

const optionalEmail = z.union([z.literal(''), z.email('Introduce un email válido')])
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Indica la fecha de nacimiento')
  .refine(
    (value) => !Number.isNaN(Date.parse(value)) && value <= localTodayInTimeZone('Europe/Madrid'),
    'Fecha no válida',
  )

export const studentSchema = z
  .object({
    firstName: z.string().trim().min(1, 'Indica el nombre').max(100, 'Máximo 100 caracteres'),
    lastName: z.string().trim().max(100, 'Máximo 100 caracteres'),
    birthDate: isoDate,
    gender: z.enum(studentGenders),
    category: z.enum(studentCategories),
    level: z.enum(studentLevels),
    clubId: z.string().min(1, 'Elige la sede habitual'),
    extraClubIds: z.array(z.string()),
    email: optionalEmail,
    phone: z.string().trim().max(30, 'Máximo 30 caracteres'),
    guardianName: z.string().trim().max(150, 'Máximo 150 caracteres'),
    guardianPhone: z.string().trim().max(30, 'Máximo 30 caracteres'),
    /** Empty means a new individual billing account. */
    accountId: z.string(),
  })
  .superRefine((value, context) => {
    if (value.category === 'child' && !value.guardianName) {
      context.addIssue({
        code: 'custom',
        path: ['guardianName'],
        message: 'El tutor legal es obligatorio para niños',
      })
    }
  })

export type StudentInput = z.infer<typeof studentSchema>

export const emptyStudentInput: StudentInput = {
  firstName: '',
  lastName: '',
  birthDate: '',
  gender: 'unspecified',
  category: 'adult',
  level: 'starter',
  clubId: '',
  extraClubIds: [],
  email: '',
  phone: '',
  guardianName: '',
  guardianPhone: '',
  accountId: '',
}
