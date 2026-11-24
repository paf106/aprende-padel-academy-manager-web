import { expect, test } from '@playwright/test'

test.describe('payments', () => {
  test('the payment amount is prefilled with a decimal comma and offers the next account', async ({
    page,
  }) => {
    await page.goto('/payments')
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Registrar pago' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Registrar pago' })
    await expect(dialog.getByLabel('Importe (€)')).toHaveValue(/^\d+,\d{2}$/)
    await expect(dialog.getByRole('button', { name: 'Registrar y siguiente' })).toBeVisible()
    await dialog.getByRole('button', { name: 'Volver' }).click()
    await expect(dialog).toBeHidden()
  })

  test('shows how the month close is going and jumps to the settlements', async ({ page }) => {
    await page.goto('/payments')
    await page.waitForLoadState('networkidle')
    const strip = page.getByText(/^Cierre de /)
    await expect(strip).toBeVisible()
    await page
      .getByRole('button', { name: /liquidaci/ })
      .first()
      .click()
    await expect(page).toHaveURL(/view=teachers/)
  })
})
