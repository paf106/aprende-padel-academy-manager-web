'use client'

import { useEffect, useState } from 'react'
import { fetchNoteCount } from '@/lib/db/notes-client'

/** How many of these classes have a note, to warn that deleting them would lose it. 0 while loading, null if it failed. */
export function useNoteCount(sessionIds: readonly string[]) {
  const key = sessionIds.join(',')
  const [state, setState] = useState<{ key: string; count: number | null }>({ key: '', count: 0 })
  useEffect(() => {
    if (!key) return
    let current = true
    void fetchNoteCount(key.split(',')).then((count) => current && setState({ key, count }))
    return () => {
      current = false
    }
  }, [key])
  return state.key === key ? state.count : 0
}

export const notesWarning = (count: number | null) =>
  count === null
    ? ' No se pudo comprobar si hay notas de clase que se perderían.'
    : count === 0
      ? ''
      : count === 1
        ? ' Se perderá 1 nota de clase.'
        : ` Se perderán ${count} notas de clase.`
