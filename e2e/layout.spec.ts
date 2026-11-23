import { expect, test } from '@playwright/test'

test.describe('layout and platform behaviour', () => {
  test('asks the browser to scale text with the system setting', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('meta[name="text-scale"]')).toHaveAttribute('content', 'scale')
  })

  test('the page behind an open dialog does not scroll', async ({ page }) => {
    await page.goto('/students')
    await page.getByRole('button', { name: 'Nuevo alumno' }).first().click()
    await expect(page.getByRole('dialog', { name: /Nuevo alumno/ })).toBeVisible()
    const overflow = await page.evaluate(() => getComputedStyle(document.documentElement).overflow)
    expect(overflow).toBe('hidden')
  })

  test('the not-found page has a target for the skip link', async ({ page }) => {
    await page.goto('/esta-pagina-no-existe')
    await expect(page.locator('#main-content')).toHaveCount(1)
  })

  test('a form drawer fits a 320px screen without sideways scroll', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/students')
    await page.getByRole('button', { name: 'Nuevo alumno' }).first().click()
    const dialog = page.getByRole('dialog', { name: /Nuevo alumno/ })
    await expect(dialog).toBeVisible()
    const overflow = await dialog.evaluate((el) => {
      const body = el.querySelector('form')!.parentElement!
      return body.scrollWidth - body.clientWidth
    })
    expect(overflow).toBeLessThanOrEqual(0)
    const columns = await dialog.evaluate((el) => {
      const grid = el.querySelector('form .grid')!
      return getComputedStyle(grid).gridTemplateColumns.split(' ').length
    })
    expect(columns).toBe(1)
  })

  test('no text is set in fixed pixel sizes below 12px', async ({ page }) => {
    await page.goto('/classes')
    const tiny = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter(
          (el) =>
            el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()),
        )
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 12)
        .map((el) => el.tagName + ':' + el.textContent!.trim().slice(0, 20)),
    )
    expect(tiny).toEqual([])
  })

  test('a collapsed menu stays collapsed from the first paint and the toggle updates it', async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem('sidebar-collapsed', '1'))
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-sidebar', 'collapsed')
    const width = await page
      .locator('aside[aria-label="Navegación del panel"]')
      .evaluate((el) => el.getBoundingClientRect().width)
    expect(width).toBe(72)
    // The Next.js dev badge sits over this corner in development, so the button is used from the keyboard.
    await page.getByRole('button', { name: 'Expandir menú' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('html')).not.toHaveAttribute('data-sidebar', /.+/)
    await expect
      .poll(() =>
        page
          .locator('aside[aria-label="Navegación del panel"]')
          .evaluate((el) => el.getBoundingClientRect().width),
      )
      .toBe(248)
  })
})
