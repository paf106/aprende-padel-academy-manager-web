-- Hardening that does not change what the app can do:
--  1. an organization can no longer point a row at a row of another organization;
--  2. the audit log can only be written by the database, and "who entered it" columns cannot be forged;
--  3. a ledger trigger function gets a fixed search_path; the player index that deletes of students need.

-- ===== 1. References stay inside the organization =====
-- Foreign keys use one id column, so Postgres alone cannot tell that a row of organization A points at one of B (and
-- foreign key checks ignore RLS). This trigger checks it for every single-column foreign key between tenant tables.
create function private.require_same_org() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  local_value text := to_jsonb(new) ->> tg_argv[1];
  found boolean;
begin
  if local_value is null then
    return new;
  end if;
  execute format('select exists (select 1 from %s where %I::text = $1 and organization_id = $2)', tg_argv[0], tg_argv[2])
    into found using local_value, new.organization_id;
  if not found then
    raise exception 'Reference to another organization: %.%', tg_table_name, tg_argv[1] using errcode = '23503';
  end if;
  return new;
end;
$$;
revoke all on function private.require_same_org() from public, anon, authenticated;

do $$
declare
  fk record;
begin
  for fk in
    select c.conrelid::regclass as child, c.confrelid::regclass as parent,
           a.attname as child_col, pa.attname as parent_col, c.conname
    from pg_constraint c
    join pg_class cc on cc.oid = c.conrelid
    join pg_namespace cn on cn.oid = cc.relnamespace
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = c.confkey[1]
    where c.contype = 'f'
      and cardinality(c.conkey) = 1
      and cn.nspname in ('core', 'classes', 'payments', 'tournaments')
      and a.attname <> 'organization_id'
      and c.confrelid <> 'core.organizations'::regclass
      and exists (select 1 from pg_attribute x where x.attrelid = c.conrelid and x.attname = 'organization_id' and not x.attisdropped)
      and exists (select 1 from pg_attribute x where x.attrelid = c.confrelid and x.attname = 'organization_id' and not x.attisdropped)
  loop
    execute format(
      'create trigger %I before insert or update of %I on %s for each row execute function private.require_same_org(%L, %L, %L)',
      'same_org_' || fk.child_col, fk.child_col, fk.child, fk.parent::text, fk.child_col, fk.parent_col
    );
  end loop;
end $$;

-- ===== 2. Audit log and authorship =====
-- The browser could insert audit rows with any user. Now only the database writes them, taking the user from the session.
drop policy audit_insert on core.audit_log;
revoke insert on core.audit_log from authenticated;

create or replace function private.audit(p_org uuid, p_op text, p_table text, p_count bigint, p_rows jsonb) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_org is distinct from (select private.current_org()) then
    raise exception 'Not your organization' using errcode = '42501';
  end if;
  if p_count > 0 then
    insert into core.audit_log (organization_id, user_id, user_email, op, table_name, row_count, row_ids)
    select p_org, (select auth.uid()), (select auth.jwt() ->> 'email'), p_op, p_table, p_count::int,
      coalesce((select array_agg((r ->> 'id')::uuid) from (select r from jsonb_array_elements(p_rows) r where r ? 'id' limit 200) x(r)), '{}');
  end if;
end;
$$;

-- A signed-in user cannot choose who entered a payment or paid a settlement. Calls with the service role (the mobile API)
-- have no user in the session and send the actor themselves.
create function private.force_author() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    if tg_op = 'UPDATE' then
      new.created_by := old.created_by;
      new.created_by_email := old.created_by_email;
    else
      new.created_by := (select auth.uid());
      new.created_by_email := (select auth.jwt() ->> 'email');
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.force_author() from public, anon;
grant execute on function private.force_author() to authenticated, service_role;
create trigger payments_force_author before insert on payments.payments
  for each row execute function private.force_author();
create trigger settlements_force_author before insert or update on payments.teacher_settlements
  for each row execute function private.force_author();

-- ===== 3. Small fixes =====
alter function private.reject_ledger_changes() set search_path = '';
create index players_student_idx on tournaments.players (student_id) where student_id is not null;

notify pgrst, 'reload schema';
