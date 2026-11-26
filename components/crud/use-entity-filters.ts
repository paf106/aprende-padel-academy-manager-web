import { useDeferredValue, useMemo, useState } from 'react'

/**
 * The state every list screen has: a search box, the filters and the rows that pass both. The box answers every
 * keystroke at once; the list behind it may lag a moment on a long list.
 */
export function useEntityFilters<T, F extends Record<string, string>>(
  items: readonly T[],
  defaults: F,
  options: { text: (item: T) => string; match: (item: T, values: F) => boolean },
) {
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [values, setValues] = useState<F>(defaults)
  const { text, match } = options

  const rows = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    return items.filter((item) => (!q || text(item).toLowerCase().includes(q)) && match(item, values))
  }, [items, deferredQuery, values, text, match])

  return {
    query,
    setQuery,
    values,
    rows,
    onFilterChange: (key: string, value: string) => setValues((current) => ({ ...current, [key]: value })),
    onClear: () => {
      setQuery('')
      setValues(defaults)
    },
  }
}
