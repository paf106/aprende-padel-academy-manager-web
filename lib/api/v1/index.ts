import type { DefinedRoute } from '@/lib/api/define'
import { adminRoutes } from '@/lib/api/v1/admin'
import { getAccount, listAccounts, patchAccount } from '@/lib/api/v1/accounts'
import { getClass, listClasses, patchAttendance, patchClass, putAttendee } from '@/lib/api/v1/classes'
import { getMe, getMyStats, patchMe } from '@/lib/api/v1/me'
import { deleteNote, getNote, putNote } from '@/lib/api/v1/notes'
import {
  createEntryRoute,
  deleteEntryRoute,
  deletePlayerRoute,
  listEntriesRoute,
  patchEntryRoute,
  searchStudentsRoute,
} from '@/lib/api/v1/tournament-entries'
import {
  createTournamentRoute,
  deleteTournamentRoute,
  getTournamentRoute,
  listTournamentsRoute,
  patchTournamentRoute,
} from '@/lib/api/v1/tournaments'
import { listCharges, getAccountCharge } from '@/lib/api/v1/charges'
import { listPaymentGroups } from '@/lib/api/v1/payment-groups'
import {
  createPayment,
  createReversal,
  getPayment,
  listPaymentMethods,
  listPayments,
} from '@/lib/api/v1/payments'
import { deleteSettlementPayment, listSettlements, putSettlementPayment } from '@/lib/api/v1/settlements'

/** Every endpoint of the API. The OpenAPI document is generated from this list. */
export const routes: DefinedRoute[] = [
  getMe,
  patchMe,
  getMyStats,
  listClasses,
  getClass,
  patchClass,
  putAttendee,
  patchAttendance,
  getNote,
  putNote,
  deleteNote,
  listPayments,
  getPayment,
  createPayment,
  createReversal,
  listPaymentMethods,
  listCharges,
  listPaymentGroups,
  getAccountCharge,
  listSettlements,
  putSettlementPayment,
  deleteSettlementPayment,
  listAccounts,
  getAccount,
  patchAccount,
  listTournamentsRoute,
  getTournamentRoute,
  createTournamentRoute,
  patchTournamentRoute,
  deleteTournamentRoute,
  listEntriesRoute,
  createEntryRoute,
  patchEntryRoute,
  deleteEntryRoute,
  deletePlayerRoute,
  searchStudentsRoute,
  ...adminRoutes,
]

/** The handler of an endpoint, by operation id: the route files of Next.js are one-liners that point here. */
export function handlerFor(operationId: string): DefinedRoute['handler'] {
  const route = routes.find((r) => r.spec.operationId === operationId)
  if (!route) throw new Error(`Unknown API operation ${operationId}`)
  return route.handler
}
