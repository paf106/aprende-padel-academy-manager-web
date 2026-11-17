-- Internal notes of a class (what was worked on, comments), written by the teacher or the admin.
-- Only the service role reaches this table: the web panel (server action) and the API check who is asking first.
-- It lives apart from classes.sessions so that saving a class from a stale copy never overwrites a note.
create table classes.session_notes (
  session_id uuid primary key references classes.sessions (id) on delete cascade,
  organization_id uuid not null references core.organizations (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  updated_by uuid,
  updated_by_email text,
  updated_at timestamptz not null default now()
);
create index session_notes_org_idx on classes.session_notes (organization_id);

alter table classes.session_notes enable row level security;
revoke all on classes.session_notes from anon, authenticated;
grant all on classes.session_notes to service_role;

-- Saves, replaces or deletes the note of a class in one step, refusing to overwrite a note that changed meanwhile.
-- p_expected is the updated_at the caller read (null when it read no note). An empty body deletes the note.
-- Returns what is stored afterwards (no row when deleted).
create function public.save_session_note(
  p_org uuid, p_actor uuid, p_email text, p_session uuid, p_body text, p_expected timestamptz
) returns table (body text, updated_by_email text, updated_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_row classes.session_notes;
  clean text := btrim(coalesce(p_body, ''));
begin
  perform 1 from classes.sessions s where s.id = p_session and s.organization_id = p_org;
  if not found then
    raise exception 'Session not found' using errcode = 'P0002';
  end if;

  select * into current_row from classes.session_notes n where n.session_id = p_session for update;

  if p_expected is not null or found then
    -- Something exists or the caller thought so: it must be the version the caller read.
    if current_row.session_id is null or current_row.updated_at is distinct from p_expected then
      raise exception 'The note changed' using errcode = 'P0001';
    end if;
  end if;

  if clean = '' then
    if current_row.session_id is null then
      return;
    end if;
    delete from classes.session_notes n where n.session_id = p_session;
    insert into core.audit_log (organization_id, user_id, user_email, op, table_name, row_count, row_ids)
      values (p_org, p_actor, p_email, 'delete', 'classes.session_notes', 1, array[p_session]);
    return;
  end if;

  insert into classes.session_notes as n (session_id, organization_id, body, updated_by, updated_by_email, updated_at)
    values (p_session, p_org, clean, p_actor, p_email, now())
    on conflict (session_id) do update
      set body = excluded.body, updated_by = excluded.updated_by,
          updated_by_email = excluded.updated_by_email, updated_at = excluded.updated_at;
  insert into core.audit_log (organization_id, user_id, user_email, op, table_name, row_count, row_ids)
    values (p_org, p_actor, p_email, 'upsert', 'classes.session_notes', 1, array[p_session]);
  return query select n.body, n.updated_by_email, n.updated_at from classes.session_notes n where n.session_id = p_session;
end;
$$;
revoke all on function public.save_session_note(uuid, uuid, text, uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.save_session_note(uuid, uuid, text, uuid, text, timestamptz) to service_role;

notify pgrst, 'reload schema';
