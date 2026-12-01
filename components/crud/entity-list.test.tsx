import { Users } from 'lucide-react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/components/ds/topbar-actions', () => ({
  TopbarActions: ({ children }: { children: unknown }) => children,
}))
const { EntityList } = await import('./entity-list')

const render = (total: number, rows: { id: string }[] = []) =>
  renderToStaticMarkup(
    <EntityList
      title="Alumnos"
      singular="alumno"
      icon={Users}
      total={total}
      emptyDescription="Prueba a quitar algún filtro."
      search={{ value: '', onChange: () => undefined, placeholder: 'Buscar', label: 'Buscar' }}
      filters={[]}
      filterValues={{}}
      onFilterChange={() => undefined}
      onClear={() => undefined}
      columns={[{ key: 'id', header: 'Id', cell: (r: { id: string }) => r.id }]}
      rows={rows}
      rowKey={(r) => r.id}
      rowName={(r) => r.id}
      rowActions={() => []}
      onCreate={() => undefined}
      firstRunExtra={<a href="/import">Importar CSV</a>}
    />,
  )

describe('EntityList empty states', () => {
  it('invites to create the first one when nothing exists yet', () => {
    const html = render(0)
    expect(html).toContain('Aún no hay alumnos')
    expect(html).toContain('Nuevo alumno')
    expect(html).toContain('Importar CSV')
    expect(html).not.toContain('coincide')
  })

  it('says nothing matches when there is data but the filters hide it', () => {
    const html = render(12)
    expect(html).toContain('Ningún alumno coincide')
    expect(html).toContain('Prueba a quitar algún filtro.')
    expect(html).not.toContain('Aún no hay')
  })
})
