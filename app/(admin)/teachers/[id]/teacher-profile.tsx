'use client'

import { BackLink } from '@/components/ds/back-link'
import { RecordNotFound } from '@/components/crud/record-not-found'
import { formatHours, formatDate } from '@/lib/core/format'
import { useState } from 'react'
import { ActiveBadge } from '@/components/ds/badge'
import { Button } from '@/components/ds/button'
import { BentoCard, BentoGrid, Stat } from '@/components/ds/card'
import { EntityHeader, PageContainer } from '@/components/ds/page-header'
import { useToast } from '@/components/ds/toast'
import { categoryLabels, levelLabels } from '@/lib/core/labels'
import { formatMoney } from '@/lib/core/money'
import { buildSettlements, settlementRecord } from '@/lib/data/billing'
import { teacherName } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import dynamic from 'next/dynamic'
import { groupSchedule } from '@/lib/core/labels'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const TeacherFormDrawer = dynamic(() => import('../teacher-form-drawer').then((m) => m.TeacherFormDrawer))

export function TeacherProfile({ id, today }: { id: string; today: string }) {
  const toast = useToast()
  const demo = useAppData()
  const { teacherById, clubLabel, groups, actions } = demo
  const settlement = buildSettlements(demo, today).find((s) => s.teacherId === id) ?? null
  const paid = settlementRecord(demo, id, today.slice(0, 7))
  const [editing, setEditing] = useState(false)
  const teacher = teacherById(id)

  if (!teacher) {
    return (
      <RecordNotFound
        title="No encontramos este profesor"
        listHref="/teachers"
        listLabel="Volver a profesores"
      />
    )
  }

  const mine = groups.filter((g) => g.teacherId === teacher.id)

  return (
    <PageContainer>
      <EntityHeader
        back={<BackLink href="/teachers">Profesores</BackLink>}
        title={teacherName(teacher)}
        subtitle={teacher.clubIds.map((clubId) => clubLabel(clubId)).join(' · ')}
        badge={<ActiveBadge active={teacher.active} />}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Editar
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                actions.setTeacherActive(teacher.id, !teacher.active)
                if (!teacher.active) toast('Profesor reactivado.')
                else
                  toast(
                    mine.length > 0
                      ? 'Profesor dado de baja. Reasigna sus grupos para que no queden sin profesor.'
                      : 'Profesor dado de baja.',
                    'success',
                    { label: 'Deshacer', onClick: () => actions.setTeacherActive(teacher.id, true) },
                  )
              }}
            >
              {teacher.active ? 'Dar de baja' : 'Reactivar'}
            </Button>
          </>
        }
      />
      <BentoGrid>
        <BentoCard span="md" title="Contacto">
          <dl className="grid gap-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Email</dt>
              <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{teacher.email || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Teléfono</dt>
              <dd className="min-w-0 text-right">{teacher.phone || '—'}</dd>
            </div>
          </dl>
        </BentoCard>
        <BentoCard span="md" title="Liquidación del mes">
          <Stat
            value={formatMoney(settlement?.totalCents ?? 0)}
            label="A liquidar"
            hint={`${settlement?.sessions ?? 0} clases terminadas · ${formatHours(settlement?.hours ?? 0)} h`}
          />
          <p className="text-xs text-muted-foreground">
            {paid
              ? `Pagada el ${formatDate(paid.paidOn)} · ${formatMoney(paid.amountCents)}`
              : (settlement?.totalCents ?? 0) === 0
                ? 'Sin clases que liquidar'
                : 'Pendiente de pago'}
          </p>
        </BentoCard>
        <BentoCard span="md" title="Sedes">
          <ul className="flex flex-wrap gap-1.5">
            {teacher.clubIds.map((clubId) => (
              <li key={clubId} className="rounded-full bg-muted px-2.5 py-1 text-xs">
                {clubLabel(clubId)}
              </li>
            ))}
          </ul>
        </BentoCard>
        <BentoCard span="full" title="Grupos que imparte">
          {mine.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no imparte ningún grupo.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {mine.map((g) => (
                <li key={g.id} className="rounded-xl border border-border p-3 text-sm">
                  <p className="font-medium">{g.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {clubLabel(g.clubId)} · {groupSchedule(g)} · {g.duration} min ·{' '}
                    {categoryLabels[g.category]} · {levelLabels[g.level]}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </BentoCard>
      </BentoGrid>
      {editing ? <TeacherFormDrawer teacher={teacher} onClose={() => setEditing(false)} /> : null}
    </PageContainer>
  )
}
