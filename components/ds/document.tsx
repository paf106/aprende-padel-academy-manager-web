import type { ReactNode } from 'react'

/** A small heading over a hairline, the way a document labels its parts. */
export function SectionLabel({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="border-b border-border pb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground"
    >
      {children}
    </h2>
  )
}

/** A small flat label for a category, a level or a venue. */
export function Tag({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{children}</span>
}

/** Label over value, one pair per line with a hairline between them. */
export function FieldList({ items }: { items: readonly (readonly [label: string, value: ReactNode])[] }) {
  return (
    <dl className="divide-y divide-border text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="grid gap-1 py-4">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="[overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
