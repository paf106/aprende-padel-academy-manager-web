import { rowKey, TABLES, tableName, type Row, type TableRows } from '@/lib/db/tables'

export type Changes = {
  /** Key columns of the rows to remove, by table. */
  deletes: Record<string, Row[]>
  upserts: Record<string, Row[]>
}

/** Rows that differ between two versions of the data. */
export function diffRows(prev: TableRows, next: TableRows): Changes {
  const changes: Changes = { deletes: {}, upserts: {} }
  for (const spec of TABLES) {
    const name = tableName(spec)
    // A table whose rows were not rebuilt is the same array: nothing in it changed, so it is not read at all.
    if (prev[name] === next[name]) continue
    const before = new Map((prev[name] ?? []).map((row) => [rowKey(spec, row), row]))
    const after = new Map((next[name] ?? []).map((row) => [rowKey(spec, row), row]))
    const upserts = [...after].filter(([key, row]) => JSON.stringify(before.get(key)) !== JSON.stringify(row))
    if (upserts.length > 0) changes.upserts[name] = upserts.map(([, row]) => row)
    if (spec.keys.length > 0 && !spec.appendOnly) {
      const deletes = [...before].filter(([key]) => !after.has(key))
      if (deletes.length > 0) {
        changes.deletes[name] = deletes.map(([, row]) =>
          Object.fromEntries(spec.keys.map((k) => [k, row[k]])),
        )
      }
    }
  }
  return changes
}

export const hasChanges = (changes: Changes) =>
  Object.keys(changes.deletes).length > 0 || Object.keys(changes.upserts).length > 0
