import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

// Regenerates lib/supabase/database.types.ts. The file is only replaced when the generator succeeds: a failed run
// must not leave an empty types file behind.
const raw = process.env.SUPABASE_DB_URL
if (!raw) throw new Error('Missing SUPABASE_DB_URL (set it in .env)')

// The password travels in the environment, not in the command line, where any process list would show it.
const url = new URL(raw)
const password = decodeURIComponent(url.password)
url.password = ''

const run = spawnSync(
  process.execPath,
  [
    'x',
    'supabase',
    'gen',
    'types',
    'typescript',
    '--db-url',
    url.toString(),
    '--schema',
    'public,core,classes,payments,tournaments',
  ],
  { encoding: 'utf8', maxBuffer: 20_000_000, env: { ...process.env, PGPASSWORD: password } },
)
const output = run.stdout ?? ''
if (run.status !== 0 || !output.includes('export type Database')) {
  console.error((run.stderr ?? '').replaceAll(password, '***').slice(0, 2000) || output.slice(0, 500))
  throw new Error('Could not generate the types; the existing file was left as it was.')
}
writeFileSync('lib/supabase/database.types.ts', output)
console.log(`wrote lib/supabase/database.types.ts (${output.split('\n').length} lines)`)
