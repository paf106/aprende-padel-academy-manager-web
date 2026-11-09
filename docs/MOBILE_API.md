# Mobile API

Endpoints under `/api/mobile` for the Expo app of teachers and students. Every request carries the Supabase access token:
`Authorization: Bearer <access_token>`. Answers are JSON, never cached, and errors are `{ "error": "mensaje en español" }`.

## Who can call it

- Users are created by hand with `bun run app-user teacher "Pablo" pablo@correo.es` or
  `bun run app-user student "Denisa" denisa@correo.es` (a password is generated when none is given).
- The role and the teacher or billing account live in `app_metadata` (`role`, `organization_id`, `teacher_id` or
  `account_id`), which users cannot edit. Admins of the web panel cannot use the mobile API.
- A **student** login belongs to a **billing account**: the tutor of a child, or a family, sees every member of it.
- Inactive teachers and accounts without active students get `403`.

## How it works

The API verifies the token, loads the data of the organization with the service role (always filtered by the
organization of the token), builds the answer with pure functions (`lib/mobile/views.ts`) and applies changes with the
same reducers as the web (`lib/data/mutations.ts`, authorization in `lib/mobile/actions.ts`). Changes are saved in one
transaction by `public.apply_changes_as`, which only the service role can run and which never touches rows of another
organization. Every save leaves an audit row and payments remember who entered them.

`SUPABASE_SECRET_KEY` must be set wherever the web app runs. The app needs a URL the phone can reach (local network in
development, the deployed site in production).

## Endpoints

| Method and path                                                      | Role    | What                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /me`                                                            | both    | Profile. Students: phone, account, members. Teachers: name, phone, clubs.                                                                                                                                                                           |
| `PATCH /me` `{ phone }`                                              | student | Changes the contact phone (adults: their phone; children: the guardian's). The email cannot be changed.                                                                                                                                             |
| `GET /classes?from&to`                                               | both    | Classes from `from` to `to` (default: 30 days back, 60 ahead; at most 400 days).                                                                                                                                                                    |
| `GET /classes/:id`                                                   | both    | One class. Students see their members and the **first names** of the classmates. Teachers see every student with name, phone and attendance.                                                                                                        |
| `PUT /classes/:id/attendance` `{ studentId?, attendance }`           | teacher | Marks one student, or everybody without `studentId`, as `present`, `absent` or `unmarked`. Not in cancelled classes.                                                                                                                                |
| `POST /classes/:id/status`                                           | teacher | `{ status: "completed" }` (only for classes that already happened), `{ status: "cancelled", reason, creditedStudentIds? }` (any reason, also days before; `single_attendee` needs the student who could come) or `{ status: "pending" }` to reopen. |
| `GET /payments?month=YYYY-MM`                                        | both    | Students: the charge of the month with the classes charged, extras and payments. Teachers: their settlement and the accounts of the students of their classes. Needs the payments module.                                                           |
| `POST /payments` `{ accountId, month, amountCents, method, paidOn }` | teacher | Registers the payment of a student of theirs. It counts directly; only an admin can void it (on the web).                                                                                                                                           |

Teachers only work on the classes they give (substitutions included) and only collect from accounts of students in
their classes or active groups. Students only see their own account.
