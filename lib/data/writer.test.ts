import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAppData } from '@/lib/data/fixtures'
import { mutations } from '@/lib/data/mutations'

const persistChanges = vi.fn()
vi.mock('@/lib/db/persist', () => ({ persistChanges: (...args: unknown[]) => persistChanges(...args) }))
const { Writer } = await import('./provider')

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const hooks = () => ({ onError: vi.fn(), onIdle: vi.fn() })

beforeEach(() => {
  persistChanges.mockReset()
})

describe('Writer', () => {
  it('returns the optimistic state at once and saves what changed', async () => {
    persistChanges.mockResolvedValue({ ok: true })
    const base = makeAppData()
    const writer = new Writer(base)
    const h = hooks()
    const student = base.students[0]
    const local = writer.apply(base, (s) => mutations.setStudentActive(s, student.id, !student.active), h)
    expect(local?.data.students[0].active).toBe(!student.active)
    await flush()
    expect(persistChanges).toHaveBeenCalledTimes(1)
    const changes = persistChanges.mock.calls[0][0]
    expect(Object.keys(changes.upserts)).toContain('core.students')
    expect(h.onIdle).not.toHaveBeenCalled()
  })

  it('saves one change after another and builds each on the previous one', async () => {
    const order: string[] = []
    persistChanges.mockImplementation(async (changes) => {
      order.push(Object.keys(changes.upserts).join(','))
      await new Promise((resolve) => setTimeout(resolve, 5))
      return { ok: true }
    })
    const base = makeAppData()
    const writer = new Writer(base)
    const h = hooks()
    const [a, b] = base.students
    const first = writer.apply(base, (s) => mutations.setStudentActive(s, a.id, !a.active), h)!
    const second = writer.apply(base, (s) => mutations.setStudentActive(s, b.id, !b.active), h)!
    expect(second.data.students[0].active).toBe(!a.active)
    expect(second.data.students[1].active).toBe(!b.active)
    expect(first.data.students[1].active).toBe(b.active)
    await new Promise((resolve) => setTimeout(resolve, 40))
    expect(persistChanges).toHaveBeenCalledTimes(2)
  })

  it('does nothing when the change leaves the data as it was', async () => {
    const base = makeAppData()
    const writer = new Writer(base)
    expect(writer.apply(base, (s) => s, hooks())).toBeNull()
    await flush()
    expect(persistChanges).not.toHaveBeenCalled()
  })

  it('reports an error and asks for a reload once the queue is idle', async () => {
    persistChanges.mockResolvedValue({ ok: false, error: 'boom' })
    const base = makeAppData()
    const writer = new Writer(base)
    const h = hooks()
    const student = base.students[0]
    writer.apply(base, (s) => mutations.setStudentActive(s, student.id, !student.active), h)
    await flush()
    expect(h.onError).toHaveBeenCalledWith('No se pudo guardar: boom', undefined)
    expect(h.onIdle).toHaveBeenCalledTimes(1)
  })

  it('reports a network failure with a friendly message', async () => {
    persistChanges.mockRejectedValue(new Error('offline'))
    const base = makeAppData()
    const writer = new Writer(base)
    const h = hooks()
    const student = base.students[0]
    writer.apply(base, (s) => mutations.setStudentActive(s, student.id, !student.active), h)
    await flush()
    expect(h.onError).toHaveBeenCalledWith(expect.stringContaining('conexión'))
    expect(h.onIdle).toHaveBeenCalledTimes(1)
  })
})

describe('Writer with an expired session', () => {
  it('tells the screen the session ended', async () => {
    persistChanges.mockResolvedValue({ ok: false, error: 'Tu sesión ha caducado.', expired: true })
    const base = makeAppData()
    const writer = new Writer(base)
    const h = hooks()
    const student = base.students[0]
    writer.apply(base, (s) => mutations.setStudentActive(s, student.id, !student.active), h)
    await flush()
    expect(h.onError).toHaveBeenCalledWith('No se pudo guardar: Tu sesión ha caducado.', true)
  })
})

describe('Writer after a payment', () => {
  it('does not ask for a reload when the save worked', async () => {
    persistChanges.mockResolvedValue({ ok: true })
    const base = makeAppData()
    const writer = new Writer(base, 'admin@academia.es')
    const h = hooks()
    const local = writer.apply(
      base,
      (s) =>
        mutations.addPayment(s, {
          accountId: s.accounts[0].id,
          month: '2026-11',
          amountCents: 1000,
          method: 'cash',
          paidOn: '2026-11-10',
        }),
      h,
    )
    await flush()
    expect(h.onIdle).not.toHaveBeenCalled()
    expect(local?.data.payments.at(-1)?.createdByEmail).toBe('admin@academia.es')
  })
})
