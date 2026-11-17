import { mkdirSync, writeFileSync } from 'node:fs'
import { routes } from '@/lib/api/v1'

/** Writes the Next.js route files from the list of endpoints: bun scripts/gen-api-routes.ts */
const byPath = new Map<string, { method: string; operationId: string }[]>()
for (const { spec } of routes) {
  byPath.set(spec.path, [
    ...(byPath.get(spec.path) ?? []),
    { method: spec.method, operationId: spec.operationId },
  ])
}
for (const [path, operations] of byPath) {
  const dir = `app/api/v1${path.replace(/\{(\w+)\}/g, '[$1]')}`
  mkdirSync(dir, { recursive: true })
  const lines = operations.map((o) => `export const ${o.method} = handlerFor('${o.operationId}')`)
  writeFileSync(
    `${dir}/route.ts`,
    `import { preflight } from '@/lib/api/cors'\nimport { handlerFor } from '@/lib/api/v1'\n\n${lines.join('\n')}\nexport const OPTIONS = preflight\n`,
  )
  console.log(dir)
}
