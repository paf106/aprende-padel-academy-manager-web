import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  configLoader: 'runner',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
      'server-only': fileURLToPath(new URL('./lib/test/server-only.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    setupFiles: ['./lib/test/setup.ts'],
    include: ['lib/**/*.test.ts', 'components/**/*.test.tsx'],
    coverage: {
      provider: 'v8',
      include: [
        'lib/payments/**',
        'lib/data/**',
        'lib/services/**',
        'lib/api/**',
        'lib/classes/**',
        'lib/core/**',
      ],
      exclude: ['**/*.test.ts', '**/fixtures.ts', '**/types.ts'],
      reporter: ['text-summary', 'json-summary'],
      thresholds: { lines: 64, functions: 60, statements: 62, branches: 56 },
    },
  },
})
