'use client'

import { ArrowLeft, Phone, Plus, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { ConfirmDialog } from '@/components/crud/confirm-dialog'
import { ActionsMenu, type MenuAction } from '@/components/ds/actions-menu'
import { Badge } from '@/components/ds/badge'
import { Button } from '@/components/ds/button'
import { Card } from '@/components/ds/card'
import { Input, Label } from '@/components/ds/input'
import { EntityHeader, PageContainer } from '@/components/ds/page-header'
import { useToast } from '@/components/ds/toast'
import { formatMoney } from '@/lib/core/money'
import { useAppData } from '@/lib/data/provider'
import {
  pairEntriesAction,
  removeEntryAction,
  removePlayerAction,
  setEntryStatusAction,
  setTournamentStatusAction,
  deleteTournamentAction,
  type ActionResult,
} from '@/lib/tournaments/actions'
import { counts, isPast, registrationOpen } from '@/lib/tournaments/rules'
import {
  formatLabels,
  kindLabels,
  type EntryRecord,
  type TournamentWithEntries,
} from '@/lib/tournaments/types'
import { formatDate } from '@/lib/core/format'
import { dateRange, tournamentState } from '../tournaments-view'
import dynamic from 'next/dynamic'

// Opened on a click: its code is downloaded then, not with every visit to the page.
const AddParticipantDrawer = dynamic(() =>
  import('./add-participant-drawer').then((m) => m.AddParticipantDrawer),
)
const TournamentFormDrawer = dynamic(() =>
  import('../tournament-form-drawer').then((m) => m.TournamentFormDrawer),
)

type Clock = { date: string; time: string }
type Removal = { kind: 'entry' | 'player'; id: string; title: string }

const namesOf = (entry: EntryRecord) => entry.players.map((p) => p.name).join(' y ')

export function TournamentDetail({ tournament, now }: { tournament: TournamentWithEntries; now: Clock }) {
  const router = useRouter()
  const toast = useToast()
  const { clubLabel } = useAppData()
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [removing, setRemoving] = useState<Removal | null>(null)
  const [pairing, setPairing] = useState<EntryRecord | null>(null)
  const [partner, setPartner] = useState('')

  const state = tournamentState(tournament, now)
  const c = counts(tournament, tournament.entries)
  const live = tournament.status === 'open' && !isPast(tournament, now.date)
  const sorted = [...tournament.entries].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  )
  const confirmed = sorted.filter((e) => e.status === 'confirmed')
  const waiting = sorted.filter((e) => e.status === 'waitlist')
  const pairs = tournament.format === 'pairs'
  const seeking = (e: EntryRecord) => pairs && e.players.length === 1

  const running = useRef(false)

  /** Runs a change, tells the result and reloads the page data. One at a time: a second tap waits for the first. */
  async function run<T>(
    action: () => Promise<ActionResult<T>>,
    message: (data: T) => string,
    after?: () => void,
  ) {
    if (running.current) return
    running.current = true
    try {
      const result = await action()
      if (!result.ok) return toast(result.error, 'error')
      toast(message(result.data))
      router.refresh()
      after?.()
    } catch (error) {
      console.error('tournament action failed', error)
      toast('No se pudo completar la acción. Inténtalo de nuevo.', 'error')
    } finally {
      running.current = false
    }
  }

  const promoted = (n: number) =>
    n > 0 ? ` ${n === 1 ? 'Sube 1 de la lista de espera.' : `Suben ${n} de la lista de espera.`}` : ''

  const entryActions = (entry: EntryRecord): MenuAction[] => [
    {
      label: 'Emparejar con…',
      hidden:
        !seeking(entry) ||
        !tournament.entries.some((o) => o.id !== entry.id && o.status === entry.status && seeking(o)),
      onSelect: () => {
        setPartner('')
        setPairing(entry)
      },
    },
    {
      label: entry.status === 'confirmed' ? 'Pasar a lista de espera' : 'Pasar a confirmados',
      onSelect: () =>
        void run(
          () =>
            setEntryStatusAction(
              tournament.id,
              entry.id,
              entry.status === 'confirmed' ? 'waitlist' : 'confirmed',
            ),
          () => (entry.status === 'confirmed' ? 'Pasa a la lista de espera.' : 'Pasa a confirmados.'),
        ),
    },
    ...entry.players.map((p): MenuAction => ({
      label: entry.players.length > 1 ? `Quitar a ${p.name}` : 'Quitar del torneo',
      tone: 'danger',
      onSelect: () => setRemoving({ kind: 'player', id: p.id, title: p.name }),
    })),
    {
      label: 'Quitar la inscripción entera',
      tone: 'danger',
      hidden: entry.players.length < 2,
      onSelect: () => setRemoving({ kind: 'entry', id: entry.id, title: namesOf(entry) }),
    },
  ]

  const list = (title: string, entries: EntryRecord[], empty: string) => (
    <Card>
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 className="text-sm font-semibold">
          {title}{' '}
          <span className="font-normal text-muted-foreground">
            ({entries.reduce((s, e) => s + e.players.length, 0)})
          </span>
        </h2>
      </div>
      {entries.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y divide-border">
          {entries.map((entry, index) => (
            <li key={entry.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <div className="grid min-w-0 gap-1">
                  {entry.players.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-medium">{p.name}</span>
                      {p.guest ? <Badge tone="neutral">De fuera</Badge> : null}
                      {p.phone ? (
                        <a
                          href={`tel:${p.phone.replace(/\s/g, '')}`}
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-brand"
                        >
                          <Phone size={12} aria-hidden="true" />
                          {p.phone}
                        </a>
                      ) : null}
                    </div>
                  ))}
                  {seeking(entry) ? <Badge tone="warning">Busca pareja</Badge> : null}
                </div>
              </div>
              <ActionsMenu size="sm" label={`Acciones de ${namesOf(entry)}`} actions={entryActions(entry)} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )

  const pairOptions = pairing
    ? tournament.entries.filter((o) => o.id !== pairing.id && o.status === pairing.status && seeking(o))
    : []

  return (
    <PageContainer>
      <EntityHeader
        back={
          <Link
            href="/tournaments"
            className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Torneos
          </Link>
        }
        title={tournament.title}
        badge={<Badge tone={state.tone}>{state.label}</Badge>}
        subtitle={`${kindLabels[tournament.kind]} · ${formatLabels[tournament.format]} · ${clubLabel(tournament.clubId)}`}
        actions={
          <>
            {tournament.status === 'open' ? (
              <Button onClick={() => setAdding(true)}>
                <Plus size={16} aria-hidden="true" />
                Añadir participante
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() =>
                  run(
                    () => setTournamentStatusAction(tournament.id, 'open'),
                    () => 'Torneo reabierto.',
                  )
                }
              >
                Reabrir
              </Button>
            )}
            <ActionsMenu
              label="Más acciones del torneo"
              actions={[
                { label: 'Editar torneo', onSelect: () => setEditing(true) },
                ...(tournament.status === 'open'
                  ? [
                      {
                        label: 'Cancelar torneo…',
                        tone: 'danger' as const,
                        onSelect: () => {
                          setReason('')
                          setCancelling(true)
                        },
                      },
                    ]
                  : []),
                ...(tournament.entries.length === 0
                  ? [{ label: 'Eliminar torneo', tone: 'danger' as const, onSelect: () => setDeleting(true) }]
                  : []),
              ]}
            />
          </>
        }
      />

      {tournament.status === 'cancelled' ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-card bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            <strong>Torneo cancelado.</strong> {tournament.cancelReason ?? 'Sin motivo indicado.'} Se conserva
            la lista de participantes; puedes reabrirlo.
          </span>
        </div>
      ) : live && c.missingForMinimum > 0 ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-card bg-warning-soft px-4 py-3 text-sm text-warning"
        >
          <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            {registrationOpen(tournament, now)
              ? `Faltan ${c.missingForMinimum} ${c.missingForMinimum === 1 ? 'persona' : 'personas'} para llegar al mínimo (${tournament.minParticipants}).`
              : `La inscripción ha terminado y faltan ${c.missingForMinimum} ${c.missingForMinimum === 1 ? 'persona' : 'personas'} para el mínimo (${tournament.minParticipants}). Decide si lo cancelas o completas la lista.`}
          </span>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid content-start gap-4">
          {list('Confirmados', confirmed, 'Todavía no hay nadie apuntado.')}
          {waiting.length > 0 ? list('Lista de espera', waiting, '') : null}
        </div>
        <div className="grid content-start gap-4">
          {tournament.poster ? (
            <Card className="overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={tournament.poster}
                alt={`Cartel de ${tournament.title}`}
                loading="lazy"
                decoding="async"
                className="w-full object-cover"
              />
            </Card>
          ) : null}
          <Card className="p-5">
            <dl className="grid gap-3 text-sm">
              {(
                [
                  ['Cuándo', `${dateRange(tournament)} · ${tournament.startTime}`],
                  ['Sede', clubLabel(tournament.clubId)],
                  [
                    'Plazas',
                    `${c.confirmed} de ${tournament.maxParticipants}${c.spotsLeft > 0 ? ` · quedan ${c.spotsLeft}` : ' · completo'}`,
                  ],
                  ['Mínimo', `${tournament.minParticipants} personas`],
                  [
                    'Inscripción hasta',
                    `${formatDate(tournament.deadlineDate)} a las ${tournament.deadlineTime}`,
                  ],
                  [
                    'Precio',
                    tournament.priceCents > 0
                      ? `${formatMoney(tournament.priceCents)} (se paga en la sede)`
                      : 'Gratis',
                  ],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          {tournament.rules ? (
            <Card className="p-5">
              <h2 className="mb-2 text-sm font-semibold">Reglas</h2>
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">{tournament.rules}</p>
            </Card>
          ) : null}
        </div>
      </div>

      {editing ? <TournamentFormDrawer tournament={tournament} onClose={() => setEditing(false)} /> : null}
      {adding ? <AddParticipantDrawer tournament={tournament} onClose={() => setAdding(false)} /> : null}

      <ConfirmDialog
        open={removing !== null}
        title={removing?.kind === 'entry' ? 'Quitar la inscripción' : 'Quitar del torneo'}
        description={`${removing?.title ?? ''} dejará de estar apuntado.${pairs && removing?.kind === 'player' ? ' Si estaba en pareja, su compañero se queda buscando pareja.' : ''} La lista de espera avanza sola.`}
        confirmLabel="Quitar"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          const target = removing
          setRemoving(null)
          if (!target) return
          void run(
            () =>
              target.kind === 'entry'
                ? removeEntryAction(tournament.id, target.id)
                : removePlayerAction(tournament.id, target.id),
            (data) => `${target.title} ya no está en el torneo.${promoted(data.promoted)}`,
          )
        }}
      />
      <ConfirmDialog
        open={pairing !== null}
        title="Emparejar"
        description={pairing ? `${namesOf(pairing)} juega con…` : ''}
        confirmLabel="Emparejar"
        confirmDisabled={!partner}
        tone="primary"
        onClose={() => setPairing(null)}
        onConfirm={() => {
          const first = pairing
          if (!first || !partner) return
          setPairing(null)
          void run(
            () => pairEntriesAction(tournament.id, first.id, partner),
            () => 'Pareja formada.',
          )
        }}
      >
        <fieldset className="mt-4 grid gap-2 text-sm">
          <legend className="sr-only">Con quién</legend>
          {pairOptions.map((option) => (
            <label key={option.id} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="partner"
                className="size-4 accent-[var(--brand)]"
                checked={partner === option.id}
                onChange={() => setPartner(option.id)}
              />
              {namesOf(option)}
            </label>
          ))}
        </fieldset>
      </ConfirmDialog>
      <ConfirmDialog
        open={cancelling}
        title="Cancelar el torneo"
        description="Los inscritos lo verán como cancelado en la app. Se conserva la lista y puedes reabrirlo cuando quieras."
        confirmLabel="Cancelar torneo"
        onClose={() => setCancelling(false)}
        onConfirm={() => {
          setCancelling(false)
          void run(
            () => setTournamentStatusAction(tournament.id, 'cancelled', reason),
            () => 'Torneo cancelado.',
          )
        }}
      >
        <div className="mt-4 grid gap-1.5">
          <Label htmlFor="cancel-reason">Motivo (opcional)</Label>
          <Input
            id="cancel-reason"
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Lluvia, no se llega al mínimo…"
          />
        </div>
      </ConfirmDialog>
      <ConfirmDialog
        open={deleting}
        title="Eliminar torneo"
        description="Se borra el torneo. No tiene inscritos. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        onClose={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false)
          void run(
            () => deleteTournamentAction(tournament.id),
            () => 'Torneo eliminado.',
            () => router.push('/tournaments'),
          )
        }}
      />
    </PageContainer>
  )
}
