'use client'

import { BackLink } from '@/components/ds/back-link'
import { RecordNotFound } from '@/components/crud/record-not-found'
import { formatDate, plural } from '@/lib/core/format'
import { useState } from 'react'
import { PaymentStatusBadge, ActiveBadge } from '@/components/ds/badge'
import { Button } from '@/components/ds/button'
import { Stat } from '@/components/ds/card'
import { FieldList, SectionLabel } from '@/components/ds/document'
import { PaymentHistory } from '@/app/(admin)/payments/payment-history'
import { TextField } from '@/components/ds/field'
import { EntityHeader, PageContainer } from '@/components/ds/page-header'
import { useToast } from '@/components/ds/toast'
import { accountKindLabel, categoryLabels, genderLabels, levelLabels } from '@/lib/core/labels'
import { formatMoney } from '@/lib/core/money'
import { buildCharges } from '@/lib/data/billing'
import { fullName } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import { ageOn } from '@/lib/payments/pricing'
import dynamic from 'next/dynamic'
import { groupSchedule } from '@/lib/core/labels'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const StudentFormDrawer = dynamic(() => import('../student-form-drawer').then((m) => m.StudentFormDrawer))

export function StudentProfile({ id, today }: { id: string; today: string }) {
  const toast = useToast()
  const demo = useAppData()
  const { studentById, teacherLabel, clubLabel, groups, actions } = demo
  const [editing, setEditing] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const student = studentById(id)

  if (!student) {
    return (
      <RecordNotFound title="No encontramos este alumno" listHref="/students" listLabel="Volver a alumnos" />
    )
  }

  const account = demo.accounts.find((a) => a.id === student.accountId)
  const accountMembers = demo.students.filter((s) => s.accountId === student.accountId)
  const charge = buildCharges(demo, today).find((c) => c.account.id === student.accountId) ?? null
  const sharedWith = accountMembers.filter((s) => s.id !== student.id).map((s) => s.firstName)
  const mine = groups.filter((g) => g.studentIds.includes(student.id))
  const years = ageOn(student.birthDate, today)
  const otherClubs = student.extraClubIds.map((clubId) => clubLabel(clubId)).filter(Boolean)

  return (
    <PageContainer>
      <EntityHeader
        back={<BackLink href="/students">Alumnos</BackLink>}
        title={fullName(student)}
        subtitle={`${categoryLabels[student.category]} · ${levelLabels[student.level]} · ${years} años`}
        badge={<ActiveBadge active={student.active} />}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Editar
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                const wasActive = student.active
                actions.setStudentActive(student.id, !wasActive)
                toast(
                  wasActive ? 'Alumno dado de baja.' : 'Alumno reactivado.',
                  'success',
                  wasActive
                    ? { label: 'Deshacer', onClick: () => actions.setStudentActive(student.id, true) }
                    : undefined,
                )
              }}
            >
              {student.active ? 'Dar de baja' : 'Reactivar'}
            </Button>
          </>
        }
      />
      <div className="grid gap-x-16 gap-y-10 pt-2 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="order-2 grid content-start gap-12 lg:order-1">
          <section aria-labelledby="student-account">
            <SectionLabel id="student-account">Cuenta de cobro</SectionLabel>
            <div className="grid gap-5 py-5">
              <div className="flex items-start justify-between gap-3">
                <div className="grid gap-1">
                  {renaming !== null && account ? (
                    <form
                      className="flex flex-wrap items-end gap-2"
                      onSubmit={(event) => {
                        event.preventDefault()
                        actions.renameAccount(account.id, renaming)
                        setRenaming(null)
                        toast('Cuenta renombrada.')
                      }}
                    >
                      <TextField
                        id="account-name"
                        label="Nombre de la cuenta"
                        value={renaming}
                        onChange={(e) => setRenaming(e.target.value)}
                      />
                      <Button type="submit" size="sm">
                        Guardar
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setRenaming(null)}>
                        Cancelar
                      </Button>
                    </form>
                  ) : (
                    <p className="flex items-center gap-3 font-medium">
                      {account?.name ?? 'Sin cuenta de cobro'}
                      {account && accountMembers.length > 1 ? (
                        <button
                          type="button"
                          className="cursor-pointer text-xs font-normal text-brand hover:underline"
                          onClick={() => setRenaming(account.name)}
                        >
                          Renombrar
                        </button>
                      ) : null}
                    </p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {account
                      ? `${accountKindLabel(accountMembers.length)} · ${plural(accountMembers.length, 'alumno', 'alumnos')}`
                      : ''}
                  </p>
                  {sharedWith.length > 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Comparte cuenta con {sharedWith.join(', ')}
                      {charge && charge.offers.length > 0
                        ? ` · Oferta: ${charge.offers.map((o) => o.name).join(', ')}`
                        : ''}
                    </p>
                  ) : null}
                </div>
                {charge ? <PaymentStatusBadge status={charge.status} /> : null}
              </div>
              {charge ? (
                <div className="relative">
                  <Stat
                    value={formatMoney(charge.balanceCents)}
                    label="Pendiente este mes"
                    href={`/payments?q=${encodeURIComponent(account?.name ?? '')}`}
                    hint={
                      charge.debtCents > charge.balanceCents
                        ? `Deuda total ${formatMoney(charge.debtCents)}`
                        : undefined
                    }
                  />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Aún no tiene cobros este mes.</p>
              )}
              {account && charge ? <PaymentHistory accountId={account.id} month={today.slice(0, 7)} /> : null}
            </div>
          </section>
          <section aria-labelledby="student-groups">
            <SectionLabel id="student-groups">
              Grupos{mine.length > 0 ? ` · ${mine.length}` : ''}
            </SectionLabel>
            {mine.length === 0 ? (
              <p className="py-5 text-sm text-muted-foreground">Aún no pertenece a ningún grupo.</p>
            ) : (
              <ul className="divide-y divide-border">
                {mine.map((g) => (
                  <li key={g.id} className="py-5">
                    <p className="font-medium">{g.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {clubLabel(g.clubId)} · {groupSchedule(g)} · {g.duration} min ·{' '}
                      {teacherLabel(g.teacherId)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside className="order-1 grid content-start gap-10 lg:order-2">
          <section aria-labelledby="student-data">
            <SectionLabel id="student-data">Datos</SectionLabel>
            <FieldList
              items={[
                ['Nacimiento', formatDate(student.birthDate)],
                ['Género', genderLabels[student.gender]],
                ['Sede habitual', clubLabel(student.clubId) ?? '—'],
                ...(otherClubs.length ? ([['Otras sedes', otherClubs.join(', ')]] as const) : []),
                [
                  'Email',
                  student.email ? (
                    <a href={`mailto:${student.email}`} className="hover:text-brand hover:underline">
                      {student.email}
                    </a>
                  ) : (
                    '—'
                  ),
                ],
                [
                  'Teléfono',
                  student.phone ? (
                    <a href={`tel:${student.phone}`} className="hover:text-brand hover:underline">
                      {student.phone}
                    </a>
                  ) : (
                    '—'
                  ),
                ],
              ]}
            />
          </section>
          <section aria-labelledby="student-guardian">
            <SectionLabel id="student-guardian">Tutor legal</SectionLabel>
            {student.category === 'child' ? (
              <FieldList
                items={[
                  ['Nombre', student.guardianName || 'Sin tutor'],
                  ...(student.guardianPhone ? ([['Teléfono', student.guardianPhone]] as const) : []),
                ]}
              />
            ) : (
              <p className="py-4 text-sm text-muted-foreground">No aplica: alumno adulto.</p>
            )}
          </section>
        </aside>
      </div>
      {editing ? <StudentFormDrawer student={student} onClose={() => setEditing(false)} /> : null}
    </PageContainer>
  )
}
