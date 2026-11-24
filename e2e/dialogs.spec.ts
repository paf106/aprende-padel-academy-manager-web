import { expect, test } from '@playwright/test'

test.describe('dialogs and form drawers', () => {
  test('Escape closes an open dropdown first and only then the form', async ({ page }) => {
    await page.goto('/classes')
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Nueva clase' }).first().click()
    const dialog = page.getByRole('dialog', { name: /Nueva clase/ })
    await expect(dialog).toBeVisible()

    await dialog.getByRole('combobox', { name: /^Profesor/ }).click()
    await expect(dialog.getByRole('listbox')).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(dialog.getByRole('listbox')).toHaveCount(0)
    await expect(dialog).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('a dropdown can be used with the keyboard alone', async ({ page }) => {
    await page.goto('/classes')
    await page.waitForLoadState('networkidle')
    await page.getByRole('combobox', { name: /^Sede:/ }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(page.getByRole('combobox', { name: /^Sede:/ })).not.toHaveAccessibleName(/Todas las sedes/)
    await expect(page.getByRole('combobox', { name: /^Sede:/ })).toBeFocused()
  })

  test('closing a drawer gives the focus back to the button that opened it', async ({ page }) => {
    await page.goto('/classes')
    await page.waitForLoadState('networkidle')
    const opener = page.getByRole('button', { name: 'Nueva clase' }).first()
    await opener.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: /Nueva clase/ })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Volver' }).click()
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
  })

  test('a form with changes asks before it is discarded', async ({ page }) => {
    await page.goto('/students')
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Nuevo alumno' }).first().click()
    const form = page.getByRole('dialog', { name: /Nuevo alumno/ })
    await form.getByLabel('Nombre').fill('Prueba')
    await form.getByRole('button', { name: 'Volver' }).click()
    const ask = page.getByRole('dialog', { name: '¿Descartar los cambios?' })
    await expect(ask).toBeVisible()
    await ask.getByRole('button', { name: 'Volver' }).click()
    await expect(form).toBeVisible()
    await expect(form.getByLabel('Nombre')).toHaveValue('Prueba')
    await form.getByRole('button', { name: 'Volver' }).click()
    await page
      .getByRole('dialog', { name: '¿Descartar los cambios?' })
      .getByRole('button', { name: 'Descartar cambios' })
      .click()
    await expect(form).toBeHidden()
  })

  test('a form without changes closes at once', async ({ page }) => {
    await page.goto('/students')
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Nuevo alumno' }).first().click()
    const form = page.getByRole('dialog', { name: /Nuevo alumno/ })
    await form.getByRole('button', { name: 'Volver' }).click()
    await expect(form).toBeHidden()
  })

  test('cancelling a day says how many classes it affects', async ({ page }) => {
    await page.goto('/classes')
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Cancelar un día' }).click()
    const dialog = page.getByRole('dialog', { name: 'Cancelar un día' })
    await expect(dialog.getByRole('status')).toContainText(/clases? pendientes?|No hay clases pendientes/)
    await dialog.getByRole('button', { name: 'Volver' }).click()
    await expect(dialog).toBeHidden()
  })
})
