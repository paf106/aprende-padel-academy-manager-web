'use client'

import { formatDate } from '@/lib/core/format'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Badge, PaymentStatusBadge, ActiveBadge } from '@/components/ds/badge'
import { Button } from '@/components/ds/button'
import { BentoCard, BentoGrid, Stat } from '@/components/ds/card'
import { PaymentHistory } from '@/app/(admin)/payments/payment-history'
import { EmptyState } from '@/components/ds/empty-state'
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

// Opened on a click: its code is downloaded then, not with every visit to the page.
const StudentFormDrawer = dynamic(() => import('../student-form-drawer').then((m) => m.StudentFormDrawer))

const DAYS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

export function StudentProfile({ id, today }: { id: string; today: string }) {
  const toast = useToast()
  const demo = useAppData()
  const { studentById, teacherLabel, clubLabel, groups, actions } = demo
  const [editing, setEditing] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const student = studentById(id)

  if (!student) {
    return (
      <PageContainer>
        <EmptyState
          icon={ArrowLeft}
          title="No encontramos este alumno"
          description="Puede que se haya eliminado."
          action={
            <Link href="/students" className="text-sm font-semibold text-brand">
              Volver a alumnos
            </Link>
          }
        />
      </PageContainer>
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
        back={
          <Link
            href="/students"
            className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft size={14} aria-hidden="true" /> Alumnos
          </Link>
        }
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
      <BentoGrid>
        <BentoCard span="md" title="Datos">
          <dl className="grid gap-3 text-sm">
            <Row label="Nacimiento" value={formatDate(student.birthDate)} />
            <Row label="Género" value={genderLabels[student.gender]} />
            <Row label="Sede habitual" value={clubLabel(student.clubId) ?? '—'} />
            {otherClubs.length ? <Row label="Otras sedes" value={otherClubs.join(', ')} /> : null}
            <Row label="Email" value={student.email || '—'} />
            <Row label="Teléfono" value={student.phone || '—'} />
          </dl>
        </BentoCard>
        <BentoCard span="md" title="Cuenta de cobro">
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
                <p className="flex items-center gap-2 font-medium">
                  {account?.name ?? 'Sin cuenta de cobro'}
                  {account && accountMembers.length > 1 ? (
                    <button
                      type="button"
                      className="text-xs font-normal text-brand hover:underline"
                      onClick={() => setRenaming(account.name)}
                    >
                      Renombrar
                    </button>
                  ) : null}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {account
                  ? `${accountKindLabel(accountMembers.length)} · ${accountMembers.length} ${accountMembers.length === 1 ? 'alumno' : 'alumnos'}`
                  : ''}
              </p>
              {sharedWith.length > 0 ? (
                <p className="text-xs text-muted-foreground">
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
          ) : (
            <p className="text-sm text-muted-foreground">Aún no tiene cobros este mes.</p>
          )}
          {account && charge ? <PaymentHistory accountId={account.id} month={today.slice(0, 7)} /> : null}
        </BentoCard>
        <BentoCard span="md" title="Tutor legal">
          {student.category === 'child' ? (
            <div className="grid gap-2 text-sm">
              <p className="font-medium">{student.guardianName || 'Sin tutor'}</p>
              {student.guardianPhone ? (
                <p className="text-muted-foreground">{student.guardianPhone}</p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No aplica: alumno adulto.</p>
          )}
        </BentoCard>
        <BentoCard span="full" title="Grupos">
          {mine.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no pertenece a ningún grupo.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {mine.map((g) => (
                <li key={g.id} className="rounded-xl border border-border p-3 text-sm">
                  <p className="font-medium">{g.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {clubLabel(g.clubId)} · {DAYS[g.weekday]} {g.start} · {g.duration} min ·{' '}
                    {teacherLabel(g.teacherId)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </BentoCard>
      </BentoGrid>
      {editing ? <StudentFormDrawer student={student} onClose={() => setEditing(false)} /> : null}
    </PageContainer>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{value}</dd>
    </div>
  )
}
