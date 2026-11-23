import { expect, test } from '@playwright/test'

test.describe('calendar', () => {
  test('the week has one labelled group per day and events say their state', async ({ page }) => {
    await page.goto('/classes?view=week')
    const days = page.getByRole('group', { name: /^(lunes|martes|miércoles|jueves|viernes|sábado|domingo)/ })
    await expect(days).toHaveCount(7)
    const events = page.getByRole('button', { name: /Pendiente|Terminada|Cancelada/ })
    test.skip((await events.count()) === 0, 'No class in the visible week')
    await expect(events.first()).toHaveAccessibleName(/\d{1,2}:\d{2}/)
  })

  test('moving over the grid does not lose the scroll position', async ({ page }) => {
    await page.goto('/classes?view=week')
    const scroller = page
      .locator('.overflow-auto, .overflow-y-auto')
      .filter({ has: page.getByRole('group').first() })
      .first()
    const before = await scroller.evaluate((el) => el.scrollTop)
    await page.mouse.move(400, 400)
    await page.mouse.move(420, 460)
    const after = await scroller.evaluate((el) => el.scrollTop)
    expect(after).toBe(before)
  })
})
