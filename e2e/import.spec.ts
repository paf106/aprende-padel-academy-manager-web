import { expect, test } from '@playwright/test'

const csv = [
  'Nombre;Apellidos;Nacimiento;Género;Categoría;Nivel;Sede',
  'Prueba Uno;Test;12/05/1990;F;adulto;medio;SEDE-QUE-NO-EXISTE',
].join('\n')

test.describe('student import', () => {
  test('reads Spanish dates, reports a bad club and lets you download the errors', async ({ page }) => {
    await page.goto('/import')
    await page.waitForLoadState('networkidle')
    await page.locator('input[type=file]').setInputFiles({
      name: 'alumnos.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv, 'utf8'),
    })
    await expect(page.getByText(/Sede desconocida/)).toBeVisible()
    await expect(page.getByText(/fecha|nacimiento/i).filter({ hasText: /no válida|inválida/ })).toHaveCount(0)
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Descargar errores' }).click(),
    ])
    expect(download.suggestedFilename()).toBe('errores-importacion.csv')
  })
})
