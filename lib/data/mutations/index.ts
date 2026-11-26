import { courseMutations } from '@/lib/data/mutations/courses'
import { groupMutations } from '@/lib/data/mutations/groups'
import { ledgerMutations } from '@/lib/data/mutations/ledger'
import { peopleMutations } from '@/lib/data/mutations/people'
import { sessionMutations } from '@/lib/data/mutations/sessions'
import type { AppData } from '@/lib/data/types'

export { membersOn } from '@/lib/data/mutations/group-calendar'
export { withIndividualNames } from '@/lib/data/mutations/people'
export { followingScope } from '@/lib/data/mutations/sessions'

/** Pure reducers: each takes the current data and returns the next. The provider applies and persists them. */
export const mutations = {
  ...peopleMutations,
  ...groupMutations,
  ...sessionMutations,
  ...courseMutations,
  ...ledgerMutations,
}

type Mutations = typeof mutations
/** The reducers with the state argument removed: what screens call. */
export type Actions = {
  [K in keyof Mutations]: Mutations[K] extends (state: AppData, ...args: infer A) => AppData
    ? (...args: A) => void
    : never
}
