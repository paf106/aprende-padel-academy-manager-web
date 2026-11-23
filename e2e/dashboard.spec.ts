import { expect, test } from '@playwright/test'

test.describe('dashboard', () => {
  test('every figure leads to the screen that explains it', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Alumnos activos' }).click()
    await expect(page).toHaveURL(/\/students$/)
    await page.goto('/')
    await page.getByRole('link', { name: /^Margen estimado/ }).click()
    await expect(page).toHaveURL(/view=profitability/)
  })

  test('the margin says what it is made of', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText(/Cobrado menos|Aún no hay cobros este mes/)).toBeVisible()
  })

  test('a student with a charge links to it from the profile', async ({ page }) => {
    await page.goto('/students')
    await page.getByRole('row').filter({ hasText: 'Activo' }).nth(1).getByRole('link').first().click()
    await expect(page).toHaveURL(/\/students\/.+/)
    const link = page.getByRole('link', { name: 'Pendiente este mes' })
    test.skip((await link.count()) === 0, 'This student has no charge this month')
    await link.click()
    await expect(page).toHaveURL(/\/payments\?q=/)
  })
})
