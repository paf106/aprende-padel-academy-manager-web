'use client'

import { useFormValues } from '@/lib/ui/use-form-values'
import { MixedCategoryNotice } from '@/components/crud/mixed-category-notice'
import { studentOptions, studentsOfOtherCategory, teachersAtClub } from '@/lib/classes/people'
import { optionsOf } from '@/lib/core/labels'
import { useMemo, useState } from 'react'
import { FormDrawer } from '@/components/crud/form-drawer'
import { SelectField, TextField } from '@/components/ds/field'
import { MultiComboboxField } from '@/components/ds/multi-combobox'
import { useToast } from '@/components/ds/toast'
import { defaultCapacity } from '@/lib/classes/capacity'
import { checkGroup, emptyGroupInput, groupSchema, type GroupInput } from '@/lib/classes/group-schema'
import { todayInOrg } from '@/lib/core/dates'
import { categoryLabels, levelLabels } from '@/lib/core/labels'
import { studentCategories, studentLevels, type ClassDuration } from '@/lib/core/types'
import { validate } from '@/lib/core/validation'
import { teacherName, type Group } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import { WEEKDAY_OPTIONS } from '@/lib/classes/weekdays'
import { DURATION_OPTIONS } from '@/lib/classes/durations'

export function GroupFormDrawer({ group, onClose }: { group?: Group; onClose: () => void }) {
  const toast = useToast()
  const { actions, activeClubs, teachers, students, groups } = useAppData()
  const { values, setValues, errors, setErrors, clearErrors } = useFormValues<GroupInput>(
    group
      ? {
          name: group.name,
          clubId: group.clubId,
          teacherId: group.teacherId,
          category: group.category,
          level: group.level,
          weekday: group.weekday,
          start: group.start,
          duration: group.duration,
          startsOn: group.startsOn,
          endsOn: group.endsOn,
          studentIds: group.studentIds,
        }
      : {
          ...emptyGroupInput,
          clubId: activeClubs[0]?.id ?? '',
          startsOn: todayInOrg(),
        },
  )
  const [regenerate, setRegenerate] = useState('future')
  const [applyFrom, setApplyFrom] = useState(() => todayInOrg())

  const teachersOf = (clubId: string) => teachersAtClub(teachers, clubId)
  const eligible = useMemo(() => students.filter((s) => s.active), [students])
  const otherCategory = studentsOfOtherCategory(students, values.studentIds, values.category)

  const patch = (changes: Partial<GroupInput>) => {
    const next = { ...values, ...changes }
    if ('clubId' in changes && !teachersOf(next.clubId).some((t) => t.id === next.teacherId))
      next.teacherId = ''
    setValues(next)
    clearErrors(Object.keys(changes))
  }

  const submit = () => {
    const parsed = validate(groupSchema, values)
    if (!parsed.ok) {
      setErrors(parsed.errors)
      return
    }
    const conflicts = checkGroup({ students, groups }, parsed.data, group?.id)
    if (Object.keys(conflicts).length) {
      setErrors(conflicts)
      return
    }
    if (group)
      actions.updateGroup(group.id, parsed.data, { regenerate: regenerate === 'future', from: applyFrom })
    else actions.createGroup(parsed.data)
    toast(group ? 'Grupo actualizado.' : 'Grupo creado. Sus clases ya aparecen en el calendario.')
    onClose()
  }

  return (
    <FormDrawer
      open
      title={group ? 'Editar grupo' : 'Nuevo grupo'}
      submitLabel={group ? 'Guardar cambios' : 'Crear grupo'}
      onSubmit={submit}
      onClose={onClose}
    >
      <TextField
        id="group-name"
        label="Nombre"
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
          onChange={(v) => patch({ category: v as GroupInput['category'] })}
          options={optionsOf(studentCategories, categoryLabels)}
        />
        <SelectField
          label="Nivel"
          value={values.level}
          onChange={(v) => patch({ level: v as GroupInput['level'] })}
          options={optionsOf(studentLevels, levelLabels)}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
        <SelectField
          label="Día"
          value={String(values.weekday)}
          onChange={(v) => patch({ weekday: Number(v) })}
          options={WEEKDAY_OPTIONS}
        />
        <TextField
          id="group-start"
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
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <TextField
          id="group-starts"
          type="date"
          label="Empieza el"
          value={values.startsOn}
          error={errors.startsOn}
          onChange={(e) => patch({ startsOn: e.target.value })}
        />
        <TextField
          id="group-ends"
          type="date"
          label="Termina el (opcional)"
          value={values.endsOn}
          error={errors.endsOn}
          onChange={(e) => patch({ endsOn: e.target.value })}
        />
      </div>
      <MultiComboboxField
        label="Alumnos"
        max={defaultCapacity[values.category]}
        value={values.studentIds}
        error={errors.studentIds}
        onChange={(ids) => {
          setValues((v) => ({ ...v, studentIds: ids }))
          clearErrors(['studentIds'])
        }}
        placeholder="Añadir alumno…"
        options={studentOptions(eligible, values)}
      />
      <MixedCategoryNotice people={otherCategory} of="group" />
      {group ? (
        <SelectField
          label="Aplicar los cambios al calendario"
          value={regenerate}
          onChange={setRegenerate}
          options={[
            { value: 'future', label: 'Actualizar las clases pendientes desde una fecha' },
            { value: 'none', label: 'No cambiar las clases ya creadas' },
          ]}
        />
      ) : null}
      {group && regenerate === 'future' ? (
        <TextField
          id="group-apply-from"
          type="date"
          label="Aplicar desde"
          hint="Las clases terminadas y canceladas no cambian. Si quitas a un alumno, deja de estar en las clases desde esta fecha."
          value={applyFrom}
          onChange={(e) => setApplyFrom(e.target.value)}
        />
      ) : null}
    </FormDrawer>
  )
}
