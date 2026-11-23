import { expect, test as setup } from '@playwright/test'

const email = process.env.E2E_EMAIL
const password = process.env.E2E_PASSWORD

setup('sign in as an admin', async ({ page }) => {
  setup.skip(
    !email || !password,
    'Set E2E_EMAIL and E2E_PASSWORD (an admin of a test organization) to run these tests.',
  )
  await page.goto('/login')
  await page.getByLabel('Email').fill(email!)
  await page.getByLabel('Contraseña', { exact: true }).fill(password!)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Resumen' })).toBeAttached()
  await page.context().storageState({ path: 'e2e/.auth/admin.json' })
})
