import next from 'eslint-config-next'

const config = [
  ...next,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-non-null-assertion': 'warn',
    },
  },
  {
    // A missing value in a test fails the test with a clear TypeError: the assertion only saves noise there.
    files: ['**/*.test.{ts,tsx}'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/.agents/**',
      '**/coverage/**',
      'lib/supabase/database.types.ts',
    ],
  },
]

export default config
