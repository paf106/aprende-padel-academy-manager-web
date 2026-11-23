import { expect, test } from '@playwright/test'

test.describe('without a session', () => {
  for (const path of ['/', '/classes', '/payments', '/students', '/tournaments']) {
    test(`${path} sends you to the login`, async ({ page }) => {
      await page.goto(path)
      await expect(page).toHaveURL(/\/login/)
      await expect(page.getByRole('heading', { level: 1, name: 'Entrar al panel' })).toBeVisible()
    })
  }

  test('the API refuses a request without a token', async ({ request }) => {
    const response = await request.get('/api/v1/me')
    expect(response.status()).toBe(401)
    expect(response.headers()['www-authenticate']).toContain('Bearer')
  })

  test('the login page has a title and a labelled form', async ({ page }) => {
    await page.goto('/login')
    await expect(page).toHaveTitle(/Entrar/)
    await expect(page.getByLabel('Email')).toBeVisible()
    await expect(page.getByLabel('Contraseña', { exact: true })).toBeVisible()
  })

  test('security headers are present', async ({ request }) => {
    const response = await request.get('/login')
    const headers = response.headers()
    expect(headers['x-frame-options']).toBe('DENY')
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
  })
})

test.describe('login password', () => {
  test('can be shown and hidden', async ({ page }) => {
    await page.goto('/login')
    const password = page.getByLabel('Contraseña', { exact: true })
    await password.fill('secreto')
    await expect(password).toHaveAttribute('type', 'password')
    await page.getByRole('button', { name: 'Mostrar contraseña' }).click()
    await expect(password).toHaveAttribute('type', 'text')
    await page.getByRole('button', { name: 'Ocultar contraseña' }).click()
    await expect(password).toHaveAttribute('type', 'password')
  })
})

test.describe('panel reads', () => {
  test('notes are not readable without a session', async ({ request }) => {
    const response = await request.get('/api/panel/notes?count=00000000-0000-4000-8000-000000000000')
    expect(response.status()).toBe(401)
  })
})
