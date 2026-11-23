import { expect, test } from '@playwright/test'

test.describe('class notes', () => {
  test('the panel reads notes with plain GET requests', async ({ request }) => {
    const none = '00000000-0000-4000-8000-000000000000'
    const count = await request.get(`/api/panel/notes?count=${none}`)
    expect(await count.json()).toEqual({ ok: true, count: 0 })
    const note = await request.get(`/api/panel/notes?session=${none}`)
    expect((await note.json()).ok).toBe(true)
    expect((await request.get('/api/panel/notes?session=no')).status()).toBe(400)
    expect((await request.get('/api/panel/notes')).status()).toBe(400)
  })

  test('opening a class loads its note', async ({ page }) => {
    await page.goto('/classes?view=week')
    const events = page.getByRole('button', { name: /Pendiente|Terminada|Cancelada/ })
    test.skip((await events.count()) === 0, 'No class in the visible week')
    await events.first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('textbox').last()).toBeVisible()
  })
})
