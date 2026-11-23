import { expect, test } from '@playwright/test'

test.describe('state in the address', () => {
  test('the calendar opens on the date and view of the link and says when a day is empty', async ({
    page,
  }) => {
    await page.goto('/classes?view=day&date=2020-01-06')
    await expect(page.getByRole('button', { name: 'Día', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByText('No hay clases el 06/01/2020')).toBeVisible()
  })

  test('changing the calendar view is kept in the address and survives a reload', async ({ page }) => {
    await page.goto('/classes')
    await page.getByRole('button', { name: 'Mes', exact: true }).click()
    await expect(page).toHaveURL(/view=month/)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Mes', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('a link to a class opens it', async ({ page }) => {
    await page.goto('/')
    const row = page.getByRole('link', { name: /Pendiente|Terminada|Cancelada/ }).first()
    test.skip((await row.count()) === 0, 'No class is scheduled for today')
    await row.click()
    await expect(page).toHaveURL(/\/classes\?.*session=/)
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('payments keep tab, search and status in the address', async ({ page }) => {
    await page.goto('/payments?q=Carlos&status=pending')
    await expect(page.getByPlaceholder('Buscar cuenta…')).toHaveValue('Carlos')
    await expect(page.getByRole('row').filter({ hasText: 'Carlos' }).first()).toBeVisible()
    await page.getByRole('tab', { name: 'Liquidaciones' }).click()
    await expect(page).toHaveURL(/view=teachers/)
    await page.reload()
    await expect(page.getByRole('tab', { name: 'Liquidaciones' })).toHaveAttribute('aria-selected', 'true')
  })
})
