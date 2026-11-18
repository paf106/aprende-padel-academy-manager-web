import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

/**
 * Creates (or updates) the login of a teacher or of a student account for the mobile app.
 *
 *   bun scripts/create-app-user.ts teacher "Pablo" pablo@correo.es [password]
 *   bun scripts/create-app-user.ts student "Denisa" denisa@correo.es [password]
 *
 * The role and the teacher or billing account are stored in app_metadata, which users cannot edit. For a student the
 * login belongs to ONE student (student_id) and pays through its billing account. A tutor with several children needs
 * one email per child: Supabase forbids repeated emails, but tutor+hugo@gmail.com and tutor+lucia@gmail.com reach the same inbox.
 */
const [role, search, email, givenPassword] = process.argv.slice(2)
if ((role !== 'teacher' && role !== 'student') || !search || !email) {
  console.error(
    'Usage: bun scripts/create-app-user.ts <teacher|student> "<name to search>" <email> [password]',
  )
  process.exit(1)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY
if (!url || !secret) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY')
const api = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } })

let appMetadata: Record<string, string>
if (role === 'teacher') {
  const { data, error } = await api
    .schema('core')
    .from('teachers')
    .select('id, organization_id, first_name, last_name, active')
    .ilike('first_name', `%${search}%`)
  if (error) throw error
  if (data.length !== 1) {
    console.error(
      data.length === 0
        ? 'No teacher found.'
        : `Several teachers match: ${data.map((t) => `${t.first_name} ${t.last_name}`.trim()).join(', ')}. Be more specific.`,
    )
    process.exit(1)
  }
  console.log(`Teacher: ${`${data[0].first_name} ${data[0].last_name}`.trim()}`)
  appMetadata = { role: 'teacher', organization_id: data[0].organization_id, teacher_id: data[0].id }
} else {
  const { data, error } = await api
    .schema('core')
    .from('students')
    .select('id, organization_id, first_name, last_name, account_id')
    .ilike('first_name', `%${search}%`)
  if (error) throw error
  if (data.length !== 1) {
    console.error(
      data.length === 0
        ? 'No student found.'
        : `Several students match: ${data.map((s) => `${s.first_name} ${s.last_name}`.trim()).join(', ')}. Be more specific.`,
    )
    process.exit(1)
  }
  const members = await api
    .schema('core')
    .from('students')
    .select('first_name, last_name')
    .eq('account_id', data[0].account_id)
  console.log(`Account of ${members.data?.map((m) => `${m.first_name} ${m.last_name}`.trim()).join(', ')}`)
  appMetadata = {
    role: 'student',
    organization_id: data[0].organization_id,
    account_id: data[0].account_id,
    student_id: data[0].id,
  }
  console.log(`Login linked to ${data[0].first_name} ${data[0].last_name}`.trim())
}

const password = givenPassword ?? randomBytes(9).toString('base64url')
const existing = (await api.auth.admin.listUsers({ perPage: 1000 })).data.users.find(
  (u) => u.email?.toLowerCase() === email.toLowerCase(),
)
if (existing) {
  const meta = existing.app_metadata as { role?: string }
  if (meta.role === 'admin')
    throw new Error('That email belongs to an admin of the web panel; use another one.')
  const { error } = await api.auth.admin.updateUserById(existing.id, {
    app_metadata: appMetadata,
    ...(givenPassword ? { password } : {}),
  })
  if (error) throw error
  console.log(`Updated ${email}${givenPassword ? ' (new password)' : ''}.`)
} else {
  const { error } = await api.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: appMetadata,
  })
  if (error) throw error
  console.log(`Created ${email}. Password: ${password}`)
}
