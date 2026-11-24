'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import { ArrowRight, CheckCircle2, CircleAlert } from 'lucide-react'
import { freeSpots } from '@/lib/classes/capacity'
import { formatMonth, plural } from '@/lib/core/format'
import { formatMoney } from '@/lib/core/money'
import { BentoCard, BentoGrid, Stat } from '@/components/ds/card'
import { ClassStatusBadge } from '@/components/ds/badge'
import { PageContainer } from '@/components/ds/page-header'
import { buildCharges, buildSettlements, groupProfitability, monthSessions } from '@/lib/data/billing'
import { categoryLabels } from '@/lib/core/labels'
import { useAppData } from '@/lib/data/provider'

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V']
const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes']

export function DashboardView({ today }: { today: string }) {
  const demo = useAppData()
  const { clubs, groups, students, teachers, teacherLabel, groupById } = demo
  const charges = useMemo(() => buildCharges(demo, today), [demo, today])
  const settlements = useMemo(() => buildSettlements(demo, today), [demo, today])
  const sessions = useMemo(() => monthSessions(demo, today), [demo, today])
  const firstSteps = [
    { label: 'Crea una sede', href: '/clubs', done: clubs.length > 0 },
    { label: 'Añade un profesor', href: '/teachers', done: teachers.length > 0 },
    { label: 'Crea un grupo', href: '/groups', done: groups.length > 0 },
    { label: 'Añade o importa alumnos', href: '/students', done: students.length > 0 },
  ]
  const todays = demo.sessions.filter((s) => s.date === today).sort((a, b) => a.start.localeCompare(b.start))
  const upcoming = demo.sessions
    .filter((s) => s.date >= today && s.status === 'pending')
    .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
    .slice(0, 5)
  const monthName = formatMonth(today.slice(0, 7))
  const due = charges.reduce((s, c) => s + c.dueCents, 0)
  const paid = charges.reduce((s, c) => s + c.paidCents, 0)
  const teacherCost = settlements.reduce((s, t) => s + t.totalCents, 0)
  const profit = groupProfitability(demo, today, charges).sort((a, b) => b.marginCents - a.marginCents)
  const unpaid = charges.filter((c) => c.status !== 'paid' && c.status !== 'none')
  const underused = groups.filter((g) => g.studentIds.length < 2)
  const tasks = [
    { label: 'Cobros pendientes este mes', count: unpaid.length, href: '/payments' },
    {
      label: 'Cuentas con deuda de meses anteriores',
      count: charges.filter((c) => c.monthsOverdue > 0).length,
      href: '/payments',
    },
    { label: 'Grupos infrautilizados (menos de 2 alumnos)', count: underused.length, href: '/groups' },
    {
      label: 'Liquidaciones de profesores por pagar',
      count: settlements.filter(
        (s) =>
          s.totalCents > 0 &&
          !demo.teacherSettlements.some((r) => r.teacherId === s.teacherId && r.month === today.slice(0, 7)),
      ).length,
      href: '/payments?view=teachers',
    },
  ]
  const slots = clubs.map((club) => ({
    club,
    days: WEEKDAYS.map((_, day) => {
      const mine = groups.filter((g) => g.active && g.clubId === club.id && g.weekday === day + 1)
      return mine.reduce((sum, g) => sum + freeSpots(g.category, g.studentIds.length), 0)
    }),
  }))

  return (
    <PageContainer>
      <h1 className="sr-only">Resumen</h1>
      <BentoGrid>
        {firstSteps.some((step) => !step.done) ? (
          <BentoCard span="xl" title="Primeros pasos">
            <ol className="divide-y divide-border">
              {firstSteps.map((step, index) => (
                <li key={step.href}>
                  <Link
                    href={step.href}
                    className="flex items-center justify-between gap-3 py-3 text-sm hover:text-brand"
                  >
                    <span className="flex items-center gap-3">
                      {step.done ? (
                        <CheckCircle2 size={18} aria-hidden="true" className="text-success" />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="grid size-[18px] place-items-center text-xs font-semibold"
                        >
                          {index + 1}
                        </span>
                      )}
                      {step.label}
                    </span>
                    <span className="text-xs text-muted-foreground">{step.done ? 'Hecho' : 'Pendiente'}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </BentoCard>
        ) : null}
        <BentoCard span="sm" compact>
          <Stat
            value={students.filter((s) => s.active).length}
            label="Alumnos activos"
            href="/students"
            hint={`${plural(groups.length, 'grupo', 'grupos')} en ${plural(clubs.length, 'sede', 'sedes')}`}
          />
        </BentoCard>
        <BentoCard span="sm" compact>
          <Stat
            value={sessions.filter((s) => s.status === 'completed').length}
            label={`Clases terminadas en ${monthName}`}
            href="/classes?view=month"
            hint={`${sessions.filter((s) => s.status === 'cancelled').length} canceladas`}
          />
        </BentoCard>
        <BentoCard span="sm" compact>
          <Stat
            value={formatMoney(paid)}
            label={`Cobrado en ${monthName}`}
            href="/payments"
            hint={`de ${formatMoney(due)} previstos`}
          />
        </BentoCard>
        <BentoCard span="sm" compact>
          <Stat
            value={formatMoney(paid - teacherCost)}
            label={`Margen estimado de ${monthName}`}
            href="/payments?view=profitability"
            hint={
              paid === 0 && teacherCost > 0
                ? 'Cobrado menos profesores. Aún no hay cobros este mes.'
                : `Cobrado menos ${formatMoney(teacherCost)} de profesores`
            }
          />
        </BentoCard>

        <BentoCard
          span="full"
          title="Hoy"
          action={
            <Link href={`/classes?view=day`} className="text-xs font-medium text-brand">
              Pasar asistencia
            </Link>
          }
        >
          {todays.length === 0 ? (
            <p className="text-sm text-muted-foreground">Hoy no hay clases.</p>
          ) : (
            <ul className="divide-y divide-border">
              {todays.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/classes?view=day&date=${s.date}&session=${s.id}`}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-brand"
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-medium tabular-nums">{s.start}</span>{' '}
                      {s.kind === 'private' ? 'Clase particular' : (groupById(s.groupId)?.name ?? 'Clase')}{' '}
                      <span className="text-xs text-muted-foreground">· {teacherLabel(s.teacherId)}</span>
                    </span>
                    <ClassStatusBadge status={s.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </BentoCard>
        <BentoCard span="xl" title="Tareas pendientes">
          <ul className="divide-y divide-border">
            {tasks.map((task) => (
              <li key={task.label}>
                <Link
                  href={task.href}
                  className="flex items-center justify-between gap-3 py-3 text-sm hover:text-brand"
                >
                  <span className="flex items-center gap-3">
                    {task.count > 0 ? (
                      <CircleAlert size={18} aria-hidden="true" className="text-warning" />
                    ) : (
                      <CheckCircle2 size={18} aria-hidden="true" className="text-success" />
                    )}
                    {task.label}
                  </span>
                  <span className="flex items-center gap-2 font-semibold tabular-nums">
                    {task.count}
                    <ArrowRight size={14} aria-hidden="true" className="text-muted-foreground" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </BentoCard>
        <BentoCard span="md" title="Próximas clases">
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay clases próximas.</p>
          ) : null}
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
            {upcoming.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {s.kind === 'private' ? 'Clase particular' : (groupById(s.groupId)?.name ?? 'Clase')}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {s.date.slice(8)}/{s.date.slice(5, 7)} · {s.start} · {teacherLabel(s.teacherId)}
                  </p>
                </div>
                <ClassStatusBadge status={s.status} />
              </li>
            ))}
          </ul>
        </BentoCard>

        <BentoCard span="lg" title="Plazas libres por sede y día">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th scope="col" className="py-1 text-left font-medium">
                  Sede
                </th>
                {WEEKDAYS.map((d, i) => (
                  <th key={d} scope="col" className="py-1 font-medium">
                    <abbr title={WEEKDAY_NAMES[i]} className="no-underline">
                      {d}
                    </abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slots.map(({ club, days }) => (
                <tr key={club.id}>
                  <th scope="row" className="py-1 pr-3 text-left font-normal text-muted-foreground">
                    {club.name}
                  </th>
                  {days.map((free, i) => (
                    <td key={i} className="p-0.5 text-center">
                      <span
                        className={`grid h-8 place-items-center rounded-lg text-xs font-semibold tabular-nums ${free === 0 ? 'bg-muted text-muted-foreground' : free < 4 ? 'bg-brand-soft text-brand-strong' : 'bg-brand text-brand-foreground'}`}
                      >
                        {free}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">
            Cada número son las plazas libres de esa sede ese día: 0 es completo, de 1 a 3 quedan pocas.
          </p>
        </BentoCard>
        <BentoCard
          span="lg"
          title="Rentabilidad por grupo"
          action={
            <Link href="/payments?view=profitability" className="text-xs font-medium text-brand">
              Ver rentabilidad
            </Link>
          }
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
            {profit.slice(0, 5).map(({ group, marginCents }) => (
              <li key={group.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">
                  {group.name}{' '}
                  <span className="text-xs text-muted-foreground">· {categoryLabels[group.category]}</span>
                </span>
                <span className={`font-semibold tabular-nums ${marginCents < 0 ? 'text-danger' : ''}`}>
                  {formatMoney(marginCents)}
                </span>
              </li>
            ))}
          </ul>
        </BentoCard>
      </BentoGrid>
    </PageContainer>
  )
}
