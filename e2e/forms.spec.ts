import { expect, test } from '@playwright/test'

test.describe('form errors', () => {
  test('a failed submit moves the focus to the first field with an error', async ({ page }) => {
    await page.goto('/students')
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Nuevo alumno' }).first().click()
    const form = page.getByRole('dialog', { name: /Nuevo alumno/ })
    await form.getByRole('button', { name: 'Crear alumno' }).click()

    const name = form.getByLabel('Nombre', { exact: true })
    await expect(name).toBeFocused()
    await expect(name).toHaveAttribute('aria-invalid', 'true')
    const messageId = await name.getAttribute('aria-describedby')
    expect(messageId).toBeTruthy()
    await expect(page.locator(`[id="${messageId}"]`)).toContainText('nombre')
  })

  test('a dropdown with an error is linked to its message and to its label', async ({ page }) => {
    await page.goto('/students')
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Nuevo alumno' }).first().click()
    const form = page.getByRole('dialog', { name: /Nuevo alumno/ })
    await form.getByLabel('Nombre', { exact: true }).fill('Prueba')
    await form.getByRole('button', { name: 'Crear alumno' }).click()
    const club = form.getByRole('combobox', { name: /^Sede habitual/ })
    await expect(club).toHaveAttribute('aria-invalid', 'true')
    const messageId = await club.getAttribute('aria-describedby')
    await expect(page.locator(`[id="${messageId}"]`)).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('optional fields say so and the form explains it', async ({ page }) => {
    await page.goto('/students')
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Nuevo alumno' }).first().click()
    const form = page.getByRole('dialog', { name: /Nuevo alumno/ })
    await expect(form.getByText('Email (opcional)')).toBeVisible()
    await expect(form.getByText(/sin la marca «\(opcional\)» son obligatorios/)).toBeVisible()
  })
})
