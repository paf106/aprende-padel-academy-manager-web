import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const pages = [
  { path: '/', title: /Resumen/ },
  { path: '/classes', title: /Clases/ },
  { path: '/groups', title: /Grupos/ },
  { path: '/courses', title: /Cursos/ },
  { path: '/students', title: /Alumnos/ },
  { path: '/payments', title: /Pagos/ },
  { path: '/payments?view=rates', title: /Pagos/ },
  { path: '/teachers', title: /Profesores/ },
  { path: '/clubs', title: /Sedes/ },
  { path: '/import', title: /Importar/ },
  { path: '/settings', title: /Ajustes/ },
]

for (const theme of ['light', 'dark'] as const) {
  for (const { path, title } of pages) {
    test.describe(`${path} (${theme})`, () => {
      test.beforeEach(async ({ page }) => {
        await page.addInitScript((value) => localStorage.setItem('theme', value), theme)
      })

      test('loads with its own title, one visible h1 and no console errors', async ({ page }) => {
        const errors: string[] = []
        // Next.js dev tooling logs this timing error; it says nothing about the app.
        page.on('pageerror', (error) => {
          if (!/cannot have a negative time stamp/.test(error.message)) errors.push(error.message)
        })
        await page.goto(path)
        await expect(page).toHaveTitle(title)
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
        expect(errors).toEqual([])
      })

      test('has no serious or critical accessibility violations', async ({ page }) => {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
        const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
        expect(
          blocking.map(
            (v) =>
              `${v.id}: ${v.nodes
                .map((n) => n.target.join(' '))
                .slice(0, 3)
                .join(' | ')}`,
          ),
        ).toEqual([])
      })
    })
  }
}
