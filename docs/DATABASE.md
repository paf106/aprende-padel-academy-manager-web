# Database schema v2

Postgres (Supabase). One schema per module; `core` holds identity, organization and clubs.
Amounts are integer cents. Time zone `Europe/Madrid`. Every table carries `organization_id` and RLS;
module tables also check `core.module_enabled('<id>')`.
Modules never link to each other with foreign keys: `classes` and `payments` only reference `core`
(session or group ids inside `payments` are logical references, without FK).

## Implemented schema

The migrations in `supabase/migrations` implement a simplified version of the design below:

- Schemas `core`, `classes`, `payments` and `private` (helpers `private.current_org()`, `private.is_admin()`, `private.module_enabled()`).
  `core`, `classes` and `payments` must be listed in the API's exposed schemas.
- Only admins of an organization can read and write its rows; teachers have no login in this version.
- `payments.payments` is append-only (insert and select only, plus a trigger that rejects updates and deletes). A mistaken payment is voided with a new row whose `reverses_id` points to it (once per payment).
- `payments.teacher_settlements` keeps what was paid to a teacher for a month (one row per teacher and month).
- `core.audit_log` records every save (user, table, operation, row ids), written by `apply_changes` from the session; payments also keep `created_by` and `created_by_email`.
- `classes.group_members.joined_on` is the day a student joined a group; earlier classes never include them.
- Students and teachers do not need a last name; teacher email and phone are optional.
  `core.students.needs_review` marks students imported with default data until an admin saves them.
- Saving goes through `public.apply_changes(changes)`: one transaction that runs as the signed-in user, takes organization_id from the session and ignores unknown columns. The app maps rows to its own types in `lib/db/mapping.ts` and writes row-level diffs, so adding a column means
  updating the migration and the mapping.
- `classes.settings` holds the end of the season; `classes.sessions.manual` marks classes created by hand, which group edits never remove.
- Club photos are stored in the public `club-photos` bucket under `<organization_id>/`; the `photo` column keeps the URL.

- The monthly fee is the rate times the classes of the month in the calendar divided by `included_per_weekly_class` per weekly class; holidays and cancellations with a discount reason are not charged, in the same month. There is no billing mode or credit timing.

The sections below describe the full target design (credit and mode columns in it are not implemented).

## 1. Core: platform, organization and clubs

```mermaid
erDiagram
    organizations ||--o{ organization_modules : activa
    organizations ||--o{ clubs : tiene
    organizations ||--o{ memberships : tiene
    organizations ||--o{ saas_invoices : factura
    clubs ||--o{ courts : tiene
    clubs ||--o{ club_closures : cierra
    profiles ||--o{ memberships : pertenece
    memberships ||--o| teachers : es

    organizations {
        uuid id PK
        text name
        text slug UK
        text timezone "Europe/Madrid"
        text logo_url
        text accent_color
        boolean onboarding_completed
        timestamptz created_at
    }
    organization_modules {
        uuid organization_id PK,FK
        text module_id PK "classes|payments|courts|inventory|tournaments"
        boolean enabled
        date enabled_from
        date enabled_until
    }
    saas_invoices {
        uuid id PK
        uuid organization_id FK
        text period "YYYY-MM"
        int amount_cents
        text status "pending|paid"
        date paid_on
        text notes
    }
    profiles {
        uuid id PK "auth.users.id"
        text full_name
        text email
        boolean is_platform_admin "superadmin"
    }
    memberships {
        uuid id PK
        uuid organization_id FK
        uuid profile_id FK
        text role "admin|teacher|student"
        boolean active
    }
    clubs {
        uuid id PK
        uuid organization_id FK
        text name "club (school)"
        text city
        text address
        text color
        boolean active
    }
    courts {
        uuid id PK
        uuid organization_id FK
        uuid club_id FK
        text name
        boolean active
    }
    club_closures {
        uuid id PK
        uuid organization_id FK
        uuid club_id FK "null = whole organization"
        date starts_on
        date ends_on
        text reason "holiday|vacation"
    }
    teachers {
        uuid id PK
        uuid organization_id FK
        uuid membership_id FK
        text full_name
        text phone
        boolean active
    }
```

## 2. Core: students and billing accounts

```mermaid
erDiagram
    organizations ||--o{ students : tiene
    clubs ||--o{ student_clubs : acoge
    students ||--o{ student_clubs : asiste
    students ||--o| guardians : "guardian (minors)"
    students ||--o{ student_level_history : evoluciona
    billing_accounts ||--o{ billing_account_members : agrupa
    students ||--o{ billing_account_members : pertenece

    students {
        uuid id PK
        uuid organization_id FK
        uuid membership_id FK "optional, future mobile access"
        text first_name
        text last_name
        date birth_date
        text gender "female|male|other|unspecified"
        text category "adult|child"
        text level "starter|beginner|intermediate|advanced|competition"
        text email
        text phone
        text status "active|inactive"
        date left_on
        timestamptz created_at
    }
    student_clubs {
        uuid student_id PK,FK
        uuid club_id PK,FK
        boolean is_home "home club"
    }
    student_level_history {
        uuid id PK
        uuid student_id FK
        text level
        date changed_on
        text note
    }
    guardians {
        uuid id PK
        uuid student_id FK
        text full_name
        text relationship
        text phone
        text email
        boolean image_consent
        timestamptz gdpr_accepted_at
    }
    billing_accounts {
        uuid id PK
        uuid organization_id FK
        text name "Garcia family | Couple X"
        text kind "individual|couple|family"
        text payment_reference UK
        boolean active
    }
    billing_account_members {
        uuid billing_account_id PK,FK
        uuid student_id PK,FK
        date starts_on
        date ends_on
    }
```

## 3. Classes

```mermaid
erDiagram
    groups ||--o{ group_members : incluye
    groups ||--o{ group_schedules : "repeats"
    groups ||--o{ sessions : genera
    sessions ||--o{ session_attendees : inscribe
    sessions ||--o{ session_audit : registra
    class_settings ||--|| organizations_ref : organiza

    class_settings {
        uuid organization_id PK
        int adult_capacity "4"
        int child_capacity "6"
        int default_duration_minutes "60"
    }
    groups {
        uuid id PK
        uuid organization_id FK
        uuid club_id FK
        uuid teacher_id FK
        text name
        text category "adult|child"
        text level
        date starts_on
        date ends_on "optional"
        int capacity
        boolean active
    }
    group_schedules {
        uuid id PK
        uuid group_id FK
        smallint weekday "1-7"
        time start_time
        smallint duration_minutes "60|90"
    }
    group_members {
        uuid group_id PK,FK
        uuid student_id PK,FK
        date joined_on
        date left_on
    }
    sessions {
        uuid id PK
        uuid organization_id FK
        uuid group_id FK
        uuid club_id FK
        uuid teacher_id FK "who teaches (substitution)"
        uuid court_id FK "optional"
        timestamptz starts_at
        smallint duration_minutes
        text category
        text status "pending|completed|cancelled"
        text cancel_reason "rain|bad_weather|other"
        text cancel_note
        int enrolled_snapshot "students when closed"
        boolean attendance_taken
    }
    session_attendees {
        uuid session_id PK,FK
        uuid student_id PK,FK
        text origin "group|drop_in"
        text attendance "unmarked|present|absent|justified"
    }
    session_audit {
        uuid id PK
        uuid session_id FK
        uuid actor_id
        text action
        jsonb detail
        timestamptz at
    }
    organizations_ref {
        uuid id PK
    }
```

Database rules (triggers and transactional functions):

- Capacity: `count(session_attendees) <= capacity` per category.
- No overlaps: a teacher cannot have two overlapping sessions.
- No sessions on `club_closures` days; session generation skips those days.
- `cancel_by_range(club, from, to, reason)`: bulk rain cancellation in one transaction.
- Marking a session `completed` stores `enrolled_snapshot` (basis of teacher pay).
- Editing "only this one" updates a single session; "this and following" regenerates the group's future sessions.

## 4. Payments

```mermaid
erDiagram
    age_segments ||--o{ individual_rates : prices
    pack_offers ||--o{ pack_offer_slots : composes
    billing_charges ||--o{ extra_charges : "adds"
    courses ||--o{ course_enrollments : enrolls
    billing_accounts_ref ||--o{ billing_periods_charges : cobra
    billing_periods ||--o{ billing_charges : contiene
    billing_charges ||--o{ billing_charge_lines : desglosa
    billing_charges ||--o{ billing_adjustments : ajusta
    billing_charges ||--o{ payments : recibe
    payments ||--o{ payment_allocations : reparte
    billing_periods ||--o{ teacher_settlements : liquida
    teacher_settlements ||--o{ teacher_settlement_lines : detalla
    teacher_pay_rates ||--o{ teacher_settlement_lines : tarifa

    age_segments {
        uuid id PK
        uuid organization_id FK
        text name "Children | Adults | Seniors"
        smallint min_age "7"
        smallint max_age "null = no limit"
    }
    individual_rates {
        uuid segment_id PK,FK
        smallint classes_per_week PK "1 | 2"
        int monthly_cents "3500 | 6000"
    }
    pack_offers {
        uuid id PK
        uuid organization_id FK
        text name "Family of 3"
        smallint classes_per_week "offers only combine equal frequencies"
        int price_cents "8000"
        boolean active
    }
    pack_offer_slots {
        uuid offer_id PK,FK
        smallint position PK
        smallint count "2 adults + 1 child"
        uuid_array segment_ids "any of these segments"
    }
    billing_settings {
        uuid organization_id PK
        text mode "included|prorate"
        smallint included_per_weekly_class "4"
        boolean charge_extra_classes
        text credit_timing "next_month|same_month"
        text_array credit_reasons "rain, bad_weather, teacher_absent..."
        smallint leave_notice_days "10"
        text_array allowed_payment_methods "cash|transfer|bizum"
    }
    rate_overrides {
        uuid id PK
        uuid organization_id FK
        text scope "student|account"
        uuid target_id
        int amount_cents
        text reason "required"
        text from_month "YYYY-MM"
        text to_month "null = open ended"
    }
    extra_charges {
        uuid id PK
        uuid billing_account_id
        uuid student_id
        text kind "drop_in|private|course"
        int amount_cents
        text month "YYYY-MM"
        uuid session_id "logical ref to classes"
        uuid course_id "logical ref to classes"
    }
    courses {
        uuid id PK
        uuid organization_id FK
        text name "June intensive"
        date starts_on
        date ends_on
        smallint_array weekdays
        int price_by_segment "course price list"
    }
    course_enrollments {
        uuid course_id PK,FK
        uuid student_id PK
    }
    billing_periods {
        uuid id PK
        uuid organization_id FK
        text month "YYYY-MM"
        text status "open|closed"
        timestamptz closed_at
        uuid closed_by
    }
    billing_charges {
        uuid id PK
        uuid organization_id FK
        uuid period_id FK
        uuid billing_account_id "logical ref to core"
        int due_cents "total to charge"
        int credit_applied_cents "credit balance"
        text status "pending|partial|paid|none"
    }
    billing_charge_lines {
        uuid id PK
        uuid charge_id FK
        uuid student_id "logical ref to core"
        text source "offer|individual|override"
        uuid offer_id FK
        int share_cents "fee or share of the offer"
        smallint included_classes
        smallint extra_classes
        int extra_cents
        int earned_credit_cents "applied next month"
        int applied_credit_cents
    }
    billing_adjustments {
        uuid id PK
        uuid charge_id FK
        int amount_cents "can be negative"
        text reason "required"
        uuid created_by
        timestamptz created_at
    }
    payments {
        uuid id PK
        uuid organization_id FK
        uuid charge_id FK
        int amount_cents
        text method "cash|transfer|bizum"
        date paid_on
        text reference
        uuid created_by
        timestamptz created_at
    }
    payment_allocations {
        uuid payment_id PK,FK
        uuid student_id PK
        int amount_cents
    }
    account_credits {
        uuid id PK
        uuid organization_id FK
        uuid billing_account_id
        int amount_cents "credit balance"
        uuid source_payment_id FK
        uuid applied_charge_id FK
    }
    teacher_pay_rates {
        uuid id PK
        uuid organization_id FK
        uuid teacher_id "null = organization default"
        text category
        smallint threshold "3"
        int below_cents "1200 per hour"
        int at_or_above_cents "1500 per hour"
    }
    teacher_settlements {
        uuid id PK
        uuid organization_id FK
        uuid period_id FK
        uuid teacher_id "logical ref to core"
        int total_cents
        text status "pending|paid"
        date paid_on
        text method "cash|transfer|bizum"
    }
    teacher_settlement_lines {
        uuid id PK
        uuid settlement_id FK
        uuid session_id "logical ref to classes"
        smallint duration_minutes
        smallint enrolled
        int hourly_cents
        int amount_cents
    }
    billing_accounts_ref {
        uuid id PK
    }
    billing_periods_charges {
        uuid id PK
    }
```

Database rules:

- `payments`, `billing_adjustments` and `session_audit` are **append-only** (a trigger rejects `update` and `delete`).
- A `closed` period accepts no changes; corrections are adjustments in the following period.
- Age segment is recalculated every month on day 1; a student turning 13 in January pays as an adult from February.
- `generate_charges(period)`: one charge per account and month. Members are grouped by classes per week and priced with
  the cheapest combination of pack offers and individual rates; if a member is missing that month the offer that
  fits is applied instead (for example family of 3 instead of family of 4). Offer prices are split across members in
  proportion to their individual rates.
- Included-classes mode: the fee includes `included_per_weekly_class × classes_per_week` classes; extra classes are
  charged `share / included` each; cancelled classes with a credit reason and holidays earn the same amount as credit,
  applied to the next month. Prorate mode keeps the old `share × (scheduled − cancelled) / scheduled` inside the month.
- A `rate_overrides` row replaces the automatic price for its months and always stores the reason.
- Drop-in classes, private classes and course enrollments create `extra_charges`; cancelling the class removes its charge.
- Overpayment: creates `account_credits`, applied to the next charge.
- Accumulated debt: view `account_debt` (unpaid balances and age in months).
- Profitability: view `group_profitability` = collected (share per group) − `teacher_settlement_lines`.

## 5. Audit, import and supporting views

```mermaid
erDiagram
    audit_log {
        uuid id PK
        uuid organization_id FK
        uuid actor_id
        text entity "charge|rate|session|payment"
        uuid entity_id
        text action
        jsonb before
        jsonb after
        timestamptz at
    }
    import_batches ||--o{ import_rows : contiene
    import_batches {
        uuid id PK
        uuid organization_id FK
        text kind "students|groups|rates"
        text status "preview|confirmed|failed"
        uuid created_by
    }
    import_rows {
        uuid id PK
        uuid batch_id FK
        int row_number
        jsonb data
        text error
    }
```

Views: `free_slots_by_club_slot` (free spots heatmap), `admin_tasks` (classes without attendance, pending
charges, full or underused groups, pending settlements), `account_debt`, `group_profitability`.

## 5b. Tournaments

Schema `tournaments` (exposed through `pgrst.db_schemas`, set in the migration). Only the service role reaches it: RLS is on and
there is no policy for authenticated users; the web panel (server actions) and the API check the role and the module first.

- `events`: club, `kind` (tournament, pozo, americano, league), `format` (individual, pairs), title, rules, `date` + `start_time`,
  `end_date` (leagues only), `deadline_date` + `deadline_time`, `price_cents` (informative), `min_participants`, `max_participants`
  (people), `poster_url`, `status` (open, cancelled), `cancel_reason`.
- `entries`: one sign-up (a person or a pair) with `status` confirmed or waitlist; the order of arrival is `created_at`.
- `players`: one or two per entry (`slot`), a student or a person from outside (`guest_name`, `guest_phone`); a student takes part
  once per event (partial unique index).
- Functions `enroll`, `remove_player`, `remove_entry`, `pair_entries`, `set_entry_status`, `reconcile` lock the event row, so places are
  never oversold, and write the audit log. Posters live in the public bucket `tournament-posters` (`<organization>/<uuid>`).

## 6. Future modules (reserved only)

```mermaid
erDiagram
    courts ||--o{ court_bookings : reserva
    inventory_items ||--o{ inventory_movements : mueve
    tournaments ||--o{ tournament_entries : inscribe

    court_bookings {
        uuid id PK
        uuid court_id FK
        timestamptz starts_at
        timestamptz ends_at
        text status
    }
    inventory_items {
        uuid id PK
        text name
        int stock
    }
    inventory_movements {
        uuid id PK
        uuid item_id FK
        int delta
    }
    tournaments {
        uuid id PK
        text name
        text format "torneo|liga"
    }
    tournament_entries {
        uuid id PK
        uuid tournament_id FK
        uuid student_id
    }
```

## Security (RLS)

- `core.current_org()` and `core.current_role()` read `app_metadata`, never `user_metadata`.
- Admin: full access to their organization. Platform superadmin (`profiles.is_platform_admin`): organizations,
  modules and SaaS billing only; support access goes through a logged read-only view.
- Teacher and student: policies defined for the future mobile app (teachers see their sessions and settlements,
  students see their classes and billing account); no web screens in the MVP.

### Venue information (`core.clubs`)

`amenities text[]` (fixed list: free_parking, showers, cafe, racket_rental, football7, tennis, pool, gym) and `opening_hours jsonb`
(keys mon..sun, each up to 2 `{open, close}` ranges in HH:MM; a missing day or an empty list is closed). Both are returned by
`GET /clubs` and `/clubs/{id}` as `amenities` and `openingHours`.

`phone`, `website` (https only) and `maps_url` (https, optional exact Google Maps link) hold the contact links; amenities now also include
`changing_rooms`, `lockers`, `shop` and `wifi` (`showers` means only showers). The API returns `phone`, `website`, `mapsUrl`.

## Loading the panel's data

`public.load_app_data(p_org, p_from_date, p_from_month)` returns every table of an organization as one JSON object
(`{"core.clubs": [...], ...}`), with the same 14-month windows and sort order as the per-table queries in
`lib/db/mapping.ts`. It is `security invoker`: a signed-in user is filtered by RLS, the service role by `p_org`.
`loadAppData` calls it once (about 200 ms instead of 600-1100 ms for 25 queries) and falls back to one query per
table if the function is missing. When a table or a window is added to `TABLES`, add it to the function in a new
migration.

## Hardening notes

- `apply_changes_as` (service role) writes only the tables of `lib/db/mapping.ts`, only appends payments, refuses rows
  with different columns and checks that the actor is a user of the organization. `apply_changes` (the panel) also
  refuses rows with different columns. If a table is added to `TABLES`, add it to the `allowed` list of
  `apply_changes_as` in a new migration.
- `private.audit` only accepts administrators of the current organization. `core.audit_log` has no write policy: only
  `apply_changes` and `apply_changes_as` write it.
- `private.purge_old_records()` removes audit rows older than 13 months, idempotency keys older than 3 days and old
  rate limit counters. It is scheduled with `pg_cron` when the extension is enabled; otherwise run it from a scheduled
  job (`select private.purge_old_records()` with the service role).
- Settings that live in the hosted project and not in this repository: leaked-password protection, MFA required for
  platform administrators (`aal2`), point-in-time recovery, log drains and the real `site_url`.
- `bun run db:verify` refuses to run against a remote database unless `DB_VERIFY_I_KNOW_THIS_WRITES` is set to its host.
