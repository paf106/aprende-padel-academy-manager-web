-- One list of the tables the panel and the API save (lib/db/mapping.ts), used by both apply_changes (the signed-in
-- administrator, with RLS) and apply_changes_as (the service role). Before, apply_changes only excluded four tables and
-- allowed any other table of core, classes or payments, so a future table with an admin policy would have been writable.
create or replace function private.panel_tables() returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'core.clubs', 'core.club_closures', 'core.teachers', 'core.teacher_clubs', 'core.billing_accounts',
    'core.students', 'core.student_clubs', 'payments.age_segments', 'payments.individual_rates',
    'payments.pack_offers', 'payments.course_rates', 'payments.billing_settings', 'payments.extra_rates',
    'payments.teacher_pay_rates', 'classes.settings', 'classes.groups', 'classes.group_members',
    'classes.courses', 'classes.course_enrollments', 'classes.sessions', 'classes.session_attendees',
    'payments.rate_overrides', 'payments.payments', 'payments.teacher_settlements', 'payments.extra_charges'
  ]
$$;
revoke all on function private.panel_tables() from public, anon;
grant execute on function private.panel_tables() to authenticated, service_role;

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
    if tbl is null or not (tbl = any (private.panel_tables())) or to_regclass(tbl) is null then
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
    if tbl is null or not (tbl = any (private.panel_tables())) or to_regclass(tbl) is null then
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
