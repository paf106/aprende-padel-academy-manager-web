import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

// Regenerates lib/supabase/database.types.ts. The file is only replaced when the generator succeeds: a failed run
// must not leave an empty types file behind.
const url = process.env.SUPABASE_DB_URL
if (!url) throw new Error('Missing SUPABASE_DB_URL (set it in .env)')

const run = spawnSync(
  'bunx',
  [
    'bunx',
    'supabase',
    'gen',
    'types',
    'typescript',
    '--db-url',
    url,
    '--schema',
    'public,core,classes,payments,tournaments',
  ],
  { encoding: 'utf8', shell: true, maxBuffer: 20_000_000 },
)
const output = run.stdout ?? ''
if (run.status !== 0 || !output.includes('export type Database')) {
  console.error((run.stderr ?? '').slice(0, 2000) || output.slice(0, 500))
  throw new Error('Could not generate the types; the existing file was left as it was.')
}
writeFileSync('lib/supabase/database.types.ts', output)
console.log(`wrote lib/supabase/database.types.ts (${output.split('\n').length} lines)`)
