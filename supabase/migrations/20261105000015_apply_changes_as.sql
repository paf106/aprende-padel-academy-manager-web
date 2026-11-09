-- Saving on behalf of a teacher or a student of the mobile app. Their JWT has no admin rights, so the web API checks what
-- they may do and then calls this function with the service role. It runs as the owner, therefore every statement is
-- tied to the organization the API passed, and rows of any other organization are never touched or overwritten.
create function private.audit_as(p_actor uuid, p_email text, p_org uuid, p_op text, p_table text, p_count bigint, p_rows jsonb) returns void
language sql
security definer
set search_path = ''
as $$
  insert into core.audit_log (organization_id, user_id, user_email, op, table_name, row_count, row_ids)
  select p_org, p_actor, p_email, p_op, p_table, p_count::int,
    coalesce((select array_agg((r ->> 'id')::uuid) from (select r from jsonb_array_elements(p_rows) r where r ? 'id' limit 200) x(r)), '{}')
  where p_count > 0
$$;
revoke all on function private.audit_as(uuid, text, uuid, text, text, bigint, jsonb) from public, anon, authenticated;
grant execute on function private.audit_as(uuid, text, uuid, text, text, bigint, jsonb) to service_role;

create function public.apply_changes_as(p_org uuid, p_actor uuid, p_email text, changes jsonb) returns void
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
  cols text;
  insert_cols text;
  sets text;
  conflict_cols text;
  key_cols text;
  affected bigint;
begin
  if org is null then
    raise exception 'No organization' using errcode = '42501';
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
       or tbl in ('core.organizations', 'core.organization_modules')
       or to_regclass(tbl) is null then
      raise exception 'Table not allowed: %', tbl using errcode = '42501';
    end if;
    if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) > 5000 then
      raise exception 'Invalid rows for %', tbl using errcode = '22023';
    end if;
    if jsonb_array_length(rows) = 0 then
      continue;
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
grant usage on schema private to service_role;

notify pgrst, 'reload schema';
