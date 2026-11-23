import { expect, test } from '@playwright/test'

const pages = ['/', '/classes', '/groups', '/students', '/payments', '/teachers', '/clubs', '/settings']

test.describe('on a phone', () => {
  for (const path of pages) {
    test(`${path} does not scroll sideways`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }

  test('fields are 16px so iOS does not zoom', async ({ page }) => {
    await page.goto('/students')
    const sizes = await page.evaluate(() =>
      [...document.querySelectorAll('input:not([type=hidden]):not(.sr-only), select, textarea')]
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .map((el) => parseFloat(getComputedStyle(el).fontSize)),
    )
    expect(sizes.length).toBeGreaterThan(0)
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(16)
  })

  test('the calendar opens on the day view and the page has a visible title', async ({ page }) => {
    await page.goto('/classes')
    await expect(page.getByRole('button', { name: 'Día', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.locator('header p').first()).toHaveText('Clases')
  })

  test('the More menu closes with Escape and gives the focus back', async ({ page }) => {
    await page.goto('/')
    const more = page.getByRole('button', { name: 'Más' })
    await more.click()
    await expect(page.locator('#more-menu')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('#more-menu')).toHaveCount(0)
    await expect(more).toBeFocused()
  })
})

test.describe('on a phone: payments', () => {
  test('an account can be charged without opening its details, and the title is not cut', async ({
    page,
  }) => {
    await page.goto('/payments')
    await expect(page.getByRole('button', { name: /^Cobrar / }).first()).toBeVisible()
    const cut = await page
      .locator('header p')
      .first()
      .evaluate((el) => el.scrollWidth > el.clientWidth)
    expect(cut).toBe(false)
  })
})
