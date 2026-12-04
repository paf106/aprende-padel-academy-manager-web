'use client'

import { Notice } from '@/components/ds/notice'
import { useFormValues } from '@/lib/ui/use-form-values'
import { MixedCategoryNotice } from '@/components/crud/mixed-category-notice'
import { studentOptions, studentsOfOtherCategory, teachersAtClub } from '@/lib/classes/people'
import { optionsOf } from '@/lib/core/labels'
import { useMemo } from 'react'
import { FormDrawer } from '@/components/crud/form-drawer'
import { MultiSelectField, SelectField, TextField } from '@/components/ds/field'
import { MultiComboboxField } from '@/components/ds/multi-combobox'
import { useToast } from '@/components/ds/toast'
import { defaultCapacity } from '@/lib/classes/capacity'
import { checkCourse, courseSchema, emptyCourseInput, type CourseInput } from '@/lib/classes/course-schema'
import { categoryLabels, levelLabels } from '@/lib/core/labels'
import { formatMoney } from '@/lib/core/money'
import { studentCategories, studentLevels, type ClassDuration } from '@/lib/core/types'
import { validate } from '@/lib/core/validation'
import { teacherName, type Course } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import { courseEnrollmentTotal } from '@/lib/payments/courses'
import { WEEKDAY_OPTIONS } from '@/lib/classes/weekdays'
import { DURATION_OPTIONS } from '@/lib/classes/durations'

export function CourseFormDrawer({ course, onClose }: { course?: Course; onClose: () => void }) {
  const toast = useToast()
  const { actions, activeClubs, teachers, students, sessions, closures, coursePrices, catalog } = useAppData()
  const { values, setValues, errors, setErrors, clearErrors } = useFormValues<CourseInput>(
    course
      ? {
          name: course.name,
          clubId: course.clubId,
          teacherId: course.teacherId,
          category: course.category,
          level: course.level,
          startsOn: course.startsOn,
          endsOn: course.endsOn,
          weekdays: course.weekdays,
          start: course.start,
          duration: course.duration,
          studentIds: course.studentIds,
        }
      : { ...emptyCourseInput, clubId: activeClubs[0]?.id ?? '' },
  )

  const teachersOf = (clubId: string) => teachersAtClub(teachers, clubId)
  const eligible = useMemo(() => students.filter((s) => s.active), [students])
  const otherCategory = studentsOfOtherCategory(students, values.studentIds, values.category)

  const total = useMemo(
    () =>
      courseEnrollmentTotal(
        students.filter((s) => values.studentIds.includes(s.id)),
        coursePrices,
        catalog.segments,
        values.startsOn || '2000-01-01',
      ),
    [students, values.studentIds, values.startsOn, coursePrices, catalog.segments],
  )

  const patch = (changes: Partial<CourseInput>) => {
    const next = { ...values, ...changes }
    if ('clubId' in changes && !teachersOf(next.clubId).some((t) => t.id === next.teacherId))
      next.teacherId = ''
    setValues(next)
    clearErrors(Object.keys(changes))
  }

  const submit = () => {
    const parsed = validate(courseSchema, values)
    if (!parsed.ok) {
      setErrors(parsed.errors)
      return
    }
    const conflicts = checkCourse({ closures, students, sessions }, parsed.data, course?.id)
    if (Object.keys(conflicts).length) {
      setErrors(conflicts)
      return
    }
    if (course) actions.updateCourse(course.id, parsed.data)
    else actions.createCourse(parsed.data)
    toast(course ? 'Curso actualizado.' : 'Curso creado. Sus clases ya aparecen en el calendario.')
    onClose()
  }

  return (
    <FormDrawer
      open
      title={course ? 'Editar curso' : 'Nuevo curso'}
      description="Un curso cerrado con fechas propias y un único pago, como el intensivo de verano."
      submitLabel={course ? 'Guardar cambios' : 'Crear curso'}
      onSubmit={submit}
      onClose={onClose}
    >
      <TextField
        id="course-name"
        label="Nombre"
        placeholder="Intensivo de junio · niños"
        value={values.name}
        error={errors.name}
        onChange={(e) => patch({ name: e.target.value })}
      />
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <SelectField
          label="Sede"
          value={values.clubId}
          error={errors.clubId}
          onChange={(v) => patch({ clubId: v })}
          options={activeClubs.map((c) => ({ value: c.id, label: c.name }))}
        />
        <SelectField
          label="Profesor"
          placeholder="Elige un profesor"
          value={values.teacherId}
          error={errors.teacherId}
          onChange={(v) => patch({ teacherId: v })}
          options={teachersOf(values.clubId).map((t) => ({ value: t.id, label: teacherName(t) }))}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <SelectField
          label="Categoría"
          value={values.category}
          onChange={(v) => patch({ category: v as CourseInput['category'] })}
          options={optionsOf(studentCategories, categoryLabels)}
        />
        <SelectField
          label="Nivel"
          value={values.level}
          onChange={(v) => patch({ level: v as CourseInput['level'] })}
          options={optionsOf(studentLevels, levelLabels)}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <TextField
          id="course-starts"
          type="date"
          label="Empieza el"
          value={values.startsOn}
          error={errors.startsOn}
          onChange={(e) => patch({ startsOn: e.target.value })}
        />
        <TextField
          id="course-ends"
          type="date"
          label="Termina el"
          value={values.endsOn}
          error={errors.endsOn}
          onChange={(e) => patch({ endsOn: e.target.value })}
        />
      </div>
      <MultiSelectField
        label="Días de la semana"
        value={values.weekdays.map(String)}
        error={errors.weekdays}
        onChange={(days) => patch({ weekdays: days.map(Number).sort() })}
        options={WEEKDAY_OPTIONS}
      />
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <TextField
          id="course-start"
          type="time"
          label="Hora"
          value={values.start}
          error={errors.start}
          onChange={(e) => patch({ start: e.target.value })}
        />
        <SelectField
          label="Duración"
          value={String(values.duration)}
          onChange={(v) => patch({ duration: Number(v) as ClassDuration })}
          options={DURATION_OPTIONS}
        />
      </div>
      <MultiComboboxField
        label="Alumnos inscritos"
        max={defaultCapacity[values.category]}
        value={values.studentIds}
        error={errors.studentIds}
        onChange={(ids) => {
          setValues((v) => ({ ...v, studentIds: ids }))
          clearErrors(['studentIds'])
        }}
        placeholder="Inscribir alumno…"
        options={studentOptions(eligible, values)}
      />
      <Notice>
        Importe total de la inscripción:{' '}
        <span className="font-semibold text-foreground">{formatMoney(total)}</span>. Se suma al cobro del mes
        en que empieza el curso, con las ofertas de familia que apliquen.
      </Notice>
      <MixedCategoryNotice people={otherCategory} of="course" />
    </FormDrawer>
  )
}
