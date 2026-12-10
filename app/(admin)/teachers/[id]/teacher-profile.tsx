'use client'

import { BackLink } from '@/components/ds/back-link'
import { RecordNotFound } from '@/components/crud/record-not-found'
import { useState, type ReactNode } from 'react'
import { ActiveBadge } from '@/components/ds/badge'
import { Button } from '@/components/ds/button'
import { EntityHeader, PageContainer } from '@/components/ds/page-header'
import { useToast } from '@/components/ds/toast'
import { categoryLabels, levelLabels } from '@/lib/core/labels'
import { teacherName } from '@/lib/data/types'
import { useAppData } from '@/lib/data/provider'
import dynamic from 'next/dynamic'
import { groupSchedule } from '@/lib/core/labels'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const TeacherFormDrawer = dynamic(() => import('../teacher-form-drawer').then((m) => m.TeacherFormDrawer))

export function TeacherProfile({ id }: { id: string }) {
  const toast = useToast()
  const demo = useAppData()
  const { teacherById, clubLabel, groups, actions } = demo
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
      <div className="grid gap-x-16 gap-y-10 pt-2 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="teacher-groups" className="order-2 lg:order-1">
          <SectionLabel id="teacher-groups">
            Grupos que imparte{mine.length > 0 ? ` · ${mine.length}` : ''}
          </SectionLabel>
          {mine.length === 0 ? (
            <p className="py-5 text-sm text-muted-foreground">Aún no imparte ningún grupo.</p>
          ) : (
            <ul className="divide-y divide-border">
              {mine.map((g) => (
                <li key={g.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-5">
                  <div className="min-w-0">
                    <p className="font-medium">{g.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {clubLabel(g.clubId)} · {groupSchedule(g)} · {g.duration} min
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Tag>{categoryLabels[g.category]}</Tag>
                    <Tag>{levelLabels[g.level]}</Tag>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="order-1 grid content-start gap-10 lg:order-2">
          <section aria-labelledby="teacher-contact">
            <SectionLabel id="teacher-contact">Contacto</SectionLabel>
            <dl className="divide-y divide-border text-sm">
              <div className="grid gap-1 py-4">
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd className="[overflow-wrap:anywhere]">
                  {teacher.email ? (
                    <a href={`mailto:${teacher.email}`} className="hover:text-brand hover:underline">
                      {teacher.email}
                    </a>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div className="grid gap-1 py-4">
                <dt className="text-xs text-muted-foreground">Teléfono</dt>
                <dd>
                  {teacher.phone ? (
                    <a href={`tel:${teacher.phone}`} className="hover:text-brand hover:underline">
                      {teacher.phone}
                    </a>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
            </dl>
          </section>
          <section aria-labelledby="teacher-clubs">
            <SectionLabel id="teacher-clubs">Sedes</SectionLabel>
            <ul className="flex flex-wrap gap-1.5 pt-4">
              {teacher.clubIds.map((clubId) => (
                <li key={clubId}>
                  <Tag>{clubLabel(clubId)}</Tag>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      {editing ? <TeacherFormDrawer teacher={teacher} onClose={() => setEditing(false)} /> : null}
    </PageContainer>
  )
}

/** A small heading over a hairline, the way a document labels its parts. */
function SectionLabel({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="border-b border-border pb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground"
    >
      {children}
    </h2>
  )
}

function Tag({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{children}</span>
}
