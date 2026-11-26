# AprendePadel Manager

Multi-club SaaS for managing padel clubs and academies. Clubs enable only the modules they need
(classes, payments, court bookings, inventory, tournaments). The MVP covers **Classes** and **Payments**.

The app UI is in Spanish. Code, identifiers, routes, tests and documentation are in English.

## Development

Requirements: Bun and Node.js 20.9+.

```bash
bun install
cp .env.example .env   # then fill in your Supabase values
bun dev                # http://localhost:3000
```

```bash
bun run lint
bun run typecheck
bun run test
bun run build
```

## Environment variables

- `NEXT_PUBLIC_SUPABASE_URL`: public project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: `sb_publishable_...` key, safe for the browser.
- `SUPABASE_SECRET_KEY`: `sb_secret_...` key, server only. Never expose it to client code or commit it.
- `SUPABASE_DB_URL`: Postgres connection string (session pooler). Only used by the `db:*` scripts, never by the app.

In Supabase, add `core`, `classes` and `payments` under Project Settings > API > Exposed schemas.

## Database

Migrations live in `supabase/migrations` and are applied with a small runner that records them in `public.app_migrations`.

```bash
bun run db:migrate   # apply pending migrations
bun run db:seed      # clubs, teachers, Pioz students and price list (made-up students unless scripts/data/pioz-students.json exists; `-- --reset --confirm-delete-organization` wipes the organization first; `-- --adopt-admins=a@b.es` moves those admins into it)
bun run db:verify    # row level security and API exposure checks (refuses a remote database)
```

## Status

The admin panel reads and writes the Supabase database. The layout loads the organization's data on the server
(`lib/db/load.ts`), screens read it through `useAppData()` and actions are pure reducers (`lib/data/mutations.ts`)
applied optimistically; the changed rows are saved by a server action (`lib/db/persist.ts`). See
[docs/DATABASE.md](docs/DATABASE.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Security checks

- `bun audit` before every release. Known and deferred: one moderate `minimatch` advisory in the ESLint chain (only used
  while linting repository files); review it again when `eslint` or `typescript-eslint` publish a fix.
- Server code that writes uses `private.audit` (the audit log is written by the database), same-organization triggers
  on every foreign key and shared rate limits (`public.rate_limit_hit`); see `supabase/migrations/…22` and `…23`.
- `bun run db:verify` checks row level security, the transactional save and the audit log against the real database.

## API

The REST API (`/api/v1`) serves the mobile app of teachers and students and any integration. Documentation:
[docs/API.md](docs/API.md), interactive at `/api/docs` and the OpenAPI document at `/api/v1/openapi.json`. Create their
logins with `bun run app-user teacher|student "<name>" <email>`.
