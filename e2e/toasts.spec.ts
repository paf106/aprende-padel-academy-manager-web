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

test.describe('undo', () => {
  test('deactivating a student can be undone from the toast', async ({ page }) => {
    await page.goto('/students')
    const row = page.getByRole('row').filter({ hasText: 'Activo' }).nth(1)
    const name = (await row.getByRole('link').first().innerText()).trim()
    await row.getByRole('button', { name: /Acciones de alumno/ }).click()
    await page.getByRole('menuitem', { name: 'Dar de baja' }).click()
    const toast = page.getByRole('status').filter({ hasText: 'Alumno dado de baja' })
    await expect(toast).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(0)
    await toast.getByRole('button', { name: 'Deshacer' }).click()
    await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(1)
    await expect(page.getByRole('row').filter({ hasText: name })).toContainText('Activo')
  })
})
