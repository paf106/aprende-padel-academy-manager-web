import { expect, test } from '@playwright/test'

test.describe('toasts', () => {
  test('an error toast is visible and usable above an open dialog', async ({ page }) => {
    await page.goto('/payments')
    await page.getByRole('button', { name: 'Registrar pago' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Registrar pago' })
    await expect(dialog).toBeVisible()
    await dialog.getByLabel('Importe (€)').fill('')
    await dialog.getByRole('button', { name: 'Registrar pago' }).click()
    const toast = dialog.getByRole('alert')
    await expect(toast).toContainText('importe válido')
    await expect(toast).toBeInViewport()
    await toast.getByRole('button', { name: 'Cerrar aviso' }).click()
    await expect(toast).toHaveCount(0)
  })
})
