-- Hardening, second pass (audit of November 2026):
--  1. apply_changes_as (service role, skips RLS) only writes the tables the panel and the API really save, only appends
--     payments, checks that the actor belongs to the organization, and both apply functions refuse rows with different columns;
--  2. private.audit is for administrators only; the rate limit table is unlogged, indexed and cleaned out of the hot path;
--  3. indexes for the month windows of load_app_data and for tournament players;
--  4. months are 01 to 12, text fields have a length limit;
--  5. one function removes old audit, idempotency and rate limit rows (schedule it with pg_cron where the extension is on).

-- ===== 1. Writes =====
create function private.rows_uniform(rows jsonb) returns boolean
language sql
immutable
set search_path = ''
as $$
  select not exists (
    select 1
    from jsonb_array_elements(rows) r
    where (select array_agg(k order by k) from jsonb_object_keys(r) k)
      is distinct from (select array_agg(k order by k) from jsonb_object_keys(rows -> 0) k)
  )
$$;

create or replace function public.apply_changes_as(p_org uuid, p_actor uuid, p_email text, changes jsonb) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  org uuid := p_org;
  step jsonb;
  op text;
  tbl text;
  rel regclass;
  rows jsonb;
  with_org jsonb;
  insert_cols text;
  sets text;
  conflict_cols text;
  key_cols text;
  affected bigint;
  -- The tables of lib/db/mapping.ts: what the panel and the API save. Nothing else (audit log, idempotency keys,
  -- notes, tournaments, organizations, modules) can be written through this function.
  allowed constant text[] := array[
    'core.clubs', 'core.club_closures', 'core.teachers', 'core.teacher_clubs', 'core.billing_accounts',
    'core.students', 'core.student_clubs', 'payments.age_segments', 'payments.individual_rates',
    'payments.pack_offers', 'payments.course_rates', 'payments.billing_settings', 'payments.extra_rates',
    'payments.teacher_pay_rates', 'classes.settings', 'classes.groups', 'classes.group_members',
    'classes.courses', 'classes.course_enrollments', 'classes.sessions', 'classes.session_attendees',
    'payments.rate_overrides', 'payments.payments', 'payments.teacher_settlements', 'payments.extra_charges'
  ];
begin
  if org is null then
    raise exception 'No organization' using errcode = '42501';
  end if;
  -- The actor is written into the audit log and into payments: it must be a user of this organization.
  if p_actor is null or not exists (
    select 1 from auth.users u
    where u.id = p_actor and u.raw_app_meta_data ->> 'organization_id' = org::text
  ) then
    raise exception 'The actor does not belong to the organization' using errcode = '42501';
  end if;
  if jsonb_typeof(changes -> 'steps') is distinct from 'array' or jsonb_array_length(changes -> 'steps') > 100 then
    raise exception 'Invalid changes' using errcode = '22023';
  end if;

  for step in select * from jsonb_array_elements(changes -> 'steps') loop
    op := step ->> 'op';
    tbl := step ->> 'table';
    rows := step -> 'rows';
    if op not in ('upsert', 'insert', 'delete') then
      raise exception 'Unknown operation %', op using errcode = '22023';
    end if;
    if tbl is null or not (tbl = any (allowed)) or to_regclass(tbl) is null then
      raise exception 'Table not allowed: %', tbl using errcode = '42501';
    end if;
    -- The payments ledger only grows.
    if tbl = 'payments.payments' and op <> 'insert' then
      raise exception 'Payments can only be added' using errcode = '42501';
    end if;
    if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) > 5000 then
      raise exception 'Invalid rows for %', tbl using errcode = '22023';
    end if;
    if jsonb_array_length(rows) = 0 then
      continue;
    end if;
    if not private.rows_uniform(rows) then
      raise exception 'Rows of % do not share the same columns', tbl using errcode = '22023';
    end if;
    rel := to_regclass(tbl);

    if op = 'delete' then
      select string_agg(format('%I', k), ', ') into key_cols from jsonb_array_elements_text(step -> 'keys') k;
      execute format(
        'delete from %s where organization_id = $2 and (%s) in (select %s from jsonb_populate_recordset(null::%s, $1))',
        rel, key_cols, key_cols, rel
      ) using rows, org;
      get diagnostics affected = row_count;
      perform private.audit_as(p_actor, p_email, org, op, tbl, affected, rows);
      continue;
    end if;

    -- Only columns that exist in the table are written; anything else in the request is ignored.
    select string_agg(format('%I', a.attname), ', ' order by a.attnum) into insert_cols
    from pg_attribute a
    where a.attrelid = rel and a.attnum > 0 and not a.attisdropped
      and (a.attname = 'organization_id' or a.attname in (select jsonb_object_keys(rows -> 0)));
    select jsonb_agg(r || jsonb_build_object('organization_id', org)) into with_org from jsonb_array_elements(rows) r;

    if op = 'insert' then
      execute format(
        'insert into %s (%s) select %s from jsonb_populate_recordset(null::%s, $1)',
        rel, insert_cols, insert_cols, rel
      ) using with_org;
      get diagnostics affected = row_count;
    else
      select string_agg(format('%I', c), ', ') into conflict_cols from jsonb_array_elements_text(step -> 'conflict') c;
      select string_agg(format('%1$I = excluded.%1$I', a.attname), ', ') into sets
      from pg_attribute a
      where a.attrelid = rel and a.attnum > 0 and not a.attisdropped
        and a.attname <> 'organization_id'
        and a.attname in (select jsonb_object_keys(rows -> 0))
        and a.attname not in (select jsonb_array_elements_text(step -> 'conflict'));
      execute format(
        'insert into %s as t (%s) select %s from jsonb_populate_recordset(null::%s, $1) on conflict (%s) %s',
        rel, insert_cols, insert_cols, rel, conflict_cols,
        case when sets is null then 'do nothing' else 'do update set ' || sets || ' where t.organization_id = excluded.organization_id' end
      ) using with_org;
      get diagnostics affected = row_count;
    end if;
    perform private.audit_as(p_actor, p_email, org, op, tbl, affected, rows);
  end loop;
end;
$$;

revoke all on function public.apply_changes_as(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.apply_changes_as(uuid, uuid, text, jsonb) to service_role;

create or replace function public.apply_changes(changes jsonb) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  org uuid := (select private.current_org());
  step jsonb;
  op text;
  tbl text;
  rel regclass;
  rows jsonb;
  with_org jsonb;
  insert_cols text;
  sets text;
  conflict_cols text;
  key_cols text;
  affected bigint;
begin
  if org is null then
    raise exception 'The user has no organization' using errcode = '42501';
  end if;
  if jsonb_typeof(changes -> 'steps') is distinct from 'array' or jsonb_array_length(changes -> 'steps') > 100 then
    raise exception 'Invalid changes' using errcode = '22023';
  end if;

  for step in select * from jsonb_array_elements(changes -> 'steps') loop
    op := step ->> 'op';
    tbl := step ->> 'table';
    rows := step -> 'rows';
    if op not in ('upsert', 'insert', 'delete') then
      raise exception 'Unknown operation %', op using errcode = '22023';
    end if;
    if split_part(tbl, '.', 1) not in ('core', 'classes', 'payments')
       or tbl in ('core.organizations', 'core.organization_modules', 'core.audit_log', 'core.idempotency_keys')
       or to_regclass(tbl) is null then
      raise exception 'Table not allowed: %', tbl using errcode = '42501';
    end if;
    if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) > 5000 then
      raise exception 'Invalid rows for %', tbl using errcode = '22023';
    end if;
    if jsonb_array_length(rows) = 0 then
      continue;
    end if;
    if not private.rows_uniform(rows) then
      raise exception 'Rows of % do not share the same columns', tbl using errcode = '22023';
    end if;
    rel := to_regclass(tbl);

    if op = 'delete' then
      select string_agg(format('%I', k), ', ') into key_cols from jsonb_array_elements_text(step -> 'keys') k;
      execute format(
        'delete from %s where (%s) in (select %s from jsonb_populate_recordset(null::%s, $1))',
        rel, key_cols, key_cols, rel
      ) using rows;
      get diagnostics affected = row_count;
      perform private.audit(org, op, tbl, affected, rows);
      continue;
    end if;

    select string_agg(format('%I', a.attname), ', ' order by a.attnum) into insert_cols
    from pg_attribute a
    where a.attrelid = rel and a.attnum > 0 and not a.attisdropped
      and (a.attname = 'organization_id' or a.attname in (select jsonb_object_keys(rows -> 0)));
    select jsonb_agg(r || jsonb_build_object('organization_id', org)) into with_org from jsonb_array_elements(rows) r;

    if op = 'insert' then
      execute format(
        'insert into %s (%s) select %s from jsonb_populate_recordset(null::%s, $1)',
        rel, insert_cols, insert_cols, rel
      ) using with_org;
      get diagnostics affected = row_count;
    else
      select string_agg(format('%I', c), ', ') into conflict_cols from jsonb_array_elements_text(step -> 'conflict') c;
      select string_agg(format('%1$I = excluded.%1$I', a.attname), ', ') into sets
      from pg_attribute a
      where a.attrelid = rel and a.attnum > 0 and not a.attisdropped
        and a.attname <> 'organization_id'
        and a.attname in (select jsonb_object_keys(rows -> 0))
        and a.attname not in (select jsonb_array_elements_text(step -> 'conflict'));
      execute format(
        'insert into %s (%s) select %s from jsonb_populate_recordset(null::%s, $1) on conflict (%s) %s',
        rel, insert_cols, insert_cols, rel, conflict_cols,
        case when sets is null then 'do nothing' else 'do update set ' || sets end
      ) using with_org;
      get diagnostics affected = row_count;
    end if;
    perform private.audit(org, op, tbl, affected, rows);
  end loop;
end;
$$;

-- ===== 2. Audit and rate limit =====
create or replace function private.audit(p_org uuid, p_op text, p_table text, p_count bigint, p_rows jsonb) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_org is distinct from (select private.current_org()) or not (select private.is_admin()) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_count > 0 then
    insert into core.audit_log (organization_id, user_id, user_email, op, table_name, row_count, row_ids)
    select p_org, (select auth.uid()), (select auth.jwt() ->> 'email'), p_op, p_table, p_count::int,
      coalesce((select array_agg((r ->> 'id')::uuid) from (select r from jsonb_array_elements(p_rows) r where r ? 'id' limit 200) x(r)), '{}');
  end if;
end;
$$;

-- Counters only matter for a few minutes: losing them in a crash is fine, and unlogged tables write no WAL.
alter table private.rate_limits set unlogged;
alter table private.rate_limits enable row level security;
create index rate_limits_window_start_idx on private.rate_limits (window_start);

create or replace function public.rate_limit_hit(p_key text, p_window_seconds integer, p_max integer)
returns table (allowed boolean, remaining integer, reset_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_hits integer;
  row_start timestamptz;
begin
  if p_key is null or length(p_key) > 200 or p_window_seconds not between 1 and 86400 or p_max not between 1 and 100000 then
    raise exception 'Invalid rate limit arguments' using errcode = '22023';
  end if;
  insert into private.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end,
        hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end
  returning r.hits, r.window_start into row_hits, row_start;
  return query select row_hits <= p_max,
    greatest(0, p_max - row_hits),
    greatest(1, ceil(extract(epoch from (row_start + make_interval(secs => p_window_seconds) - now())))::integer);
end;
$$;
revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

-- ===== 3. Indexes =====
create index payments_org_month_idx on payments.payments (organization_id, month);
create index extra_charges_org_month_idx on payments.extra_charges (organization_id, month);
create index teacher_settlements_org_month_idx on payments.teacher_settlements (organization_id, month);
create index players_event_idx on tournaments.players (event_id);

-- ===== 4. Data rules =====
-- Months are 01 to 12 (the old pattern accepted 2026-13).
do $$
declare
  c record;
begin
  for c in
    select conrelid::regclass as tbl, conname, pg_get_constraintdef(oid) as def
    from pg_constraint
    where contype = 'c' and pg_get_constraintdef(oid) like '%\d{4}-\d{2}%'
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
    execute format(
      'alter table %s add constraint %I %s',
      c.tbl, c.conname, replace(c.def, '\d{4}-\d{2}', '\d{4}-(0[1-9]|1[0-2])')
    );
  end loop;
end $$;

alter table core.students
  add constraint students_text_length check (
    char_length(first_name) <= 100 and char_length(last_name) <= 100 and char_length(email) <= 254
    and char_length(phone) <= 30 and char_length(guardian_name) <= 150 and char_length(guardian_phone) <= 30
  );
alter table core.teachers
  add constraint teachers_text_length check (
    char_length(first_name) <= 100 and char_length(last_name) <= 100 and char_length(email) <= 254
    and char_length(phone) <= 30
  );
alter table core.clubs
  add constraint clubs_text_length check (
    char_length(name) <= 120 and char_length(address) <= 200 and char_length(city) <= 100
  );

-- ===== 5. Retention =====
-- Audit rows are kept 13 months, idempotency keys 3 days, rate limit counters 1 day.
create function private.purge_old_records() returns void
language sql
security definer
set search_path = ''
as $$
  delete from core.audit_log where at < now() - interval '13 months';
  delete from core.idempotency_keys where created_at < now() - interval '3 days';
  delete from private.rate_limits where window_start < now() - interval '1 day';
$$;
revoke all on function private.purge_old_records() from public, anon, authenticated;
grant execute on function private.purge_old_records() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purge-old-records', '17 3 * * *', 'select private.purge_old_records()');
  end if;
end $$;

notify pgrst, 'reload schema';
