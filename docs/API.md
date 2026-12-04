# API v1

REST API under `/api/v1` for the mobile app of teachers and students, for admins and for any integration. The
interactive documentation is at `/api/docs` (in production only for signed-in admins) and the OpenAPI 3.1 document at
`/api/v1/openapi.json`. Both are **generated from the same zod schemas that validate the requests**, so they cannot drift
from the code.

## Conventions

| Topic          | Rule                                                                                                                                                                                                                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication | `Authorization: Bearer <Supabase access token>`. The role (`admin`, `teacher`, `student`) and the ids come from `app_metadata`, which users cannot edit.                                                                                                                               |
| Format         | JSON in camelCase. Money is an integer of cents (`amountCents`, currency EUR). Dates `YYYY-MM-DD`, months `YYYY-MM`, times `HH:MM` in the venue's time (Europe/Madrid).                                                                                                                |
| Resources      | Plural nouns, no verbs in paths. State changes are `PATCH` with the new state; actions that create something are `POST` to a sub-resource (`/payments/{id}/reversal`).                                                                                                                 |
| Lists          | Cursor pagination: `?limit=25&cursor=…` answers `{ data, meta: { limit, count, nextCursor } }`. Filters and `q` are query parameters.                                                                                                                                                  |
| Status codes   | `200`, `201` + `Location`, `204`, `304`, `400` (broken JSON), `401`, `403`, `404`, `409`, `412`, `413`, `415`, `422`, `429`, `500`.                                                                                                                                                    |
| Errors         | `application/problem+json` (RFC 9457): `type`, `title`, `status`, `code` (stable, for programs), `detail` (Spanish, for people), `errors[]` per field on `422`, `blockers[]` on `409 has_history`, `requestId`.                                                                        |
| Request ids    | Every answer has `X-Request-Id`; send your own (8–64 chars) to correlate. It is also in the server logs.                                                                                                                                                                               |
| Idempotency    | `POST /payments` **requires** `Idempotency-Key` (8–128 chars). A retry with the same key and body returns the first answer (`Idempotent-Replayed: true`) instead of creating a second payment; the same key with another body is `422 idempotency_key_reused`. Keys are kept 24 hours. |
| Concurrency    | Single resources send an `ETag` and honour `If-None-Match` (`304`). `PATCH` honours `If-Match`: a stale version is `412`.                                                                                                                                                              |
| Rate limit     | Per user, `API_RATE_LIMIT_PER_MINUTE` (default 120). `RateLimit-Limit/Remaining/Reset` on every answer, `429` + `Retry-After` when exceeded. The counter is in memory per instance; put a shared limiter in front when running several instances.                                      |
| Limits         | JSON bodies up to 100 KB, `Content-Type: application/json`.                                                                                                                                                                                                                            |
| Data window    | The last 14 months. Older months answer `422 month_out_of_range` instead of an empty `200`.                                                                                                                                                                                            |
| CORS           | Closed by default (native apps, servers). List browser origins in `API_ALLOWED_ORIGINS` to allow them.                                                                                                                                                                                 |

## Who can do what

| Resource                                                               | Admin                                                                                               | Teacher                                                  | Student                                                                              |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `GET/PATCH /me`                                                        | read                                                                                                | read                                                     | read, change phone                                                                   |
| `GET /me/stats`                                                        | —                                                                                                   | classes given, hours and clubs (season and total)        | classes attended and clubs (season and total, per family member)                     |
| `/tournaments` (and `/entries`, `/players`)                            | full: create, edit, cancel, add and remove people, pair                                             | read; no sign-ups                                        | read, sign up (themselves, a family member, a partner), sign off before the deadline |
| `/classes/{id}/note`                                                   | read, write, delete                                                                                 | their classes: read, write, delete                       | — (the note is internal)                                                             |
| `GET /clubs`, `GET /clubs/{id}`                                        | full                                                                                                | active clubs, public data (name, address, photo, courts) | same                                                                                 |
| `/classes`                                                             | all, filters, finish/cancel/reopen, attendance                                                      | their own; same actions                                  | their account's classes (classmates' first names only)                               |
| `/payments`, `/charges`                                                | everything; reverse payments                                                                        | their students' accounts; **register** payments          | their own account                                                                    |
| `/settlements`, `/teachers/{id}/settlements/{month}/payment`           | everything; mark as paid / undo                                                                     | their own (read)                                         | —                                                                                    |
| `/students`, `/teachers`, `/clubs`, `/groups`, `/courses`, `/accounts` | full CRUD (`DELETE` answers `409 has_history` when there is history; use `PATCH {"active": false}`) | —                                                        | —                                                                                    |

A teacher asking for a class of somebody else gets `404`, so its existence is not revealed. Teachers and students that
are not active get `403`, and the payment endpoints answer `403 module_disabled` when the module is off.

## How it works

`lib/api/define.ts` (`defineRoute`) wraps every endpoint with: request id, rate limit, authentication and role check,
validation of path, query and body, idempotency, conditional requests and problem answers. Endpoints live in
`lib/api/v1/*.ts`; the files under `app/api/v1` only point to them (`bun scripts/gen-api-routes.ts` writes them, and a
test fails if one is missing).

Business rules are the same as in the web panel: the pure reducers of `lib/data/mutations/`, the billing of
`lib/data/billing.ts` and the rules of `lib/services/actions.ts`. The API verifies the token, loads the data of the
organization with the service role (always filtered by the organization of the token) and saves changes in one
transaction with `public.apply_changes_as`, which only the service role can run and which never touches rows of another
organization. Every save leaves an audit row, and payments remember who entered them.

`SUPABASE_SECRET_KEY` must be set wherever the web app runs, and the URL must be reachable by the phones.

## Creating logins

`bun run app-user teacher "Pablo" pablo@correo.es` or `bun run app-user student "Denisa" denisa@correo.es` (a password
is generated when none is given). A student login belongs to **one student** (`student_id`): classes, classmates, statistics and tournaments are theirs alone. Payments stay per **billing account** (the family pays together). A tutor with several children needs one email per child (`tutor+hugo@gmail.com` reaches the same inbox). Old logins with only `account_id` resolve to the single active student of the account; with several the API answers `403 student_not_linked` and the login must be created again. Admins of the web panel use their own token on the same API.

## Adding an endpoint

1. Define it with `defineRoute` in `lib/api/v1/` (schemas, roles, response) and add it to `routes` in `lib/api/v1/index.ts`.
2. Run `bun scripts/gen-api-routes.ts`.
3. The documentation updates itself; `lib/api/api.test.ts` checks the route files and the conventions.

## Class notes

Each class can have one internal note (up to 1000 characters): what was worked on and comments. It is stored in
`classes.session_notes`, apart from the class, so saving a class from an old copy never overwrites a note. `GET` returns
an `ETag` (the time of the last edit); `PUT` replaces the note and needs `If-Match` with that `ETag` when a note already
exists, otherwise it answers `412 note_changed` and writes nothing. An empty text deletes the note (`204`). Every save
leaves an audit row. The web panel uses the same service (`lib/services/notes.ts`).

## Statistics

`GET /me/stats` counts in the database, so it covers the whole history. A class counts for a student when it was given
(completed) and they were not marked absent; for a teacher, when it was completed. The season runs from 1 September to
30 June.

## Tournaments

The module must be contracted (`GET /me` lists `modules`; without it the endpoints answer `403 module_disabled`). An event is a
`tournament`, `pozo`, `americano` or `league` (the only one with `endDate`), for `individual` people or for `pairs`. The price is
informative (it is paid at the venue). Maximum and minimum count **people**, also in pairs.

- **Places:** if everybody of an entry does not fit, it goes to the waiting list (`status: waitlist`). When somebody signs off,
  or the admin raises the maximum, the waiting list moves up in order of arrival (the first entries that fit). Places are
  counted inside the database under a lock, so they are never oversold (`db:verify` checks it with parallel sign-ups).
- **Pairs:** a student signs up with a partner (another student, who sees it in their app) or alone ("looking for a partner",
  `seeking: true`). If one of a pair signs off, the other stays looking for a partner. The admin pairs two people who are
  looking (`PATCH …/entries/{id} { pairWith }`, both in the same list).
- **Deadline:** `deadlineDate` + `deadlineTime` (proposed: the day before at 20:00). Until then students sign up and off by
  themselves (`registrationOpen`); after it only the admin can, as long as the event is not cancelled.
- **Privacy:** students and teachers see first names only (and the id of their own players); admins see full names, phones and
  who is from outside. `GET /students/search?q=` returns first name and the initial of the surname, at least 2 letters.
- **Cancel:** `PATCH { status: "cancelled", cancelReason }` keeps the list; `open` reopens. `DELETE` only without entries.

## Teacher payments by group

`GET /payment-groups?month=` (teachers only) returns `groups` (their active groups, by day and time, each with its students:
`studentId`, `name`, `accountId`, `accountName`) and `others` (students who only had other classes that month). Payments are per
billing account, so the same account shows up in every group where one of its students is; the status of each account is in
`/charges`.

## Sessions and failures

- `401` means the token is no longer valid or the identity behind it changed (the role was taken away, the user is banned or
  deleted, or moved). It is re-read at most once a minute (`lib/security/identity.ts`). A failure of that check or of the
  database is a `500`, never a `401`: clients sign the user out on `401`, and an outage must not do that.
- A tournament `poster` must be an image of the academy's own storage (`tournament-posters` bucket); the panel uploads it.

## Forgot password

Not part of `/api/v1`: the web pages do it. `/forgot-password` asks Supabase for an email (always the same answer, whether the account exists or not, and rate limited per email and per address). The link opens `/reset-password`, where the new password is sent with the one-time token of the link, so no session is created. The app's login screen sends the same email. The link is built from `NEXT_PUBLIC_SITE_URL` (never from the request headers, which anyone can forge); that address plus `/reset-password` must be listed in Supabase → Authentication → URL Configuration → Redirect URLs. The new password follows the project's rule (10 characters with upper case, lower case and digits, `lib/core/password.ts`), the token is removed from the address as soon as the page reads it, and the recovery session is closed once the password changes.

Changing the password through this flow signs out every device (`logout?scope=global`), the mobile app included. When a session is revoked the user lands on `/login?error=unauthorized&r=<hmac>`; the `r` signature (`lib/security/revocation.ts`, valid 3 minutes) stops other sites from forcing a logout with a plain link.
