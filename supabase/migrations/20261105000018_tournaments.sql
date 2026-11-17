-- Tournaments module: tournaments, "pozos", americanos and leagues with their sign-ups.
-- Only the service role reaches these tables (the web panel through server actions and the API, which check who is
-- asking and that the organization has the module), so no policy exists for authenticated users and RLS denies them.
create schema tournaments;
grant usage on schema tournaments to service_role;

create table tournaments.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references core.organizations (id) on delete cascade,
  club_id uuid not null references core.clubs (id) on delete restrict,
  kind text not null check (kind in ('tournament', 'pozo', 'americano', 'league')),
  -- individual: each person signs up; pairs: a pair (or a person looking for a partner) signs up.
  format text not null check (format in ('individual', 'pairs')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  -- The rules, as text.
  description text not null default '' check (char_length(description) <= 4000),
  date date not null,
  start_time time not null,
  -- Only leagues last several days.
  end_date date,
  -- Until then people can sign up and sign off by themselves (local time of the venue, like classes).
  deadline_date date not null,
  deadline_time time not null default '20:00',
  -- Informative: it is paid at the venue.
  price_cents integer not null default 0 check (price_cents >= 0),
  -- Counted in people, also for pairs.
  min_participants integer not null check (min_participants >= 0),
  max_participants integer not null check (max_participants >= 1),
  poster_url text not null default '',
  status text not null default 'open' check (status in ('open', 'cancelled')),
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 200),
  created_at timestamptz not null default now(),
  created_by uuid,
  check (min_participants <= max_participants),
  check (end_date is null or (kind = 'league' and end_date >= date)),
  check (deadline_date <= date)
);
create index events_org_date_idx on tournaments.events (organization_id, date);
create index events_club_idx on tournaments.events (club_id);

create table tournaments.entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references core.organizations (id) on delete cascade,
  event_id uuid not null references tournaments.events (id) on delete cascade,
  status text not null check (status in ('confirmed', 'waitlist')),
  created_at timestamptz not null default now(),
  created_by uuid,
  created_by_email text
);
create index entries_event_idx on tournaments.entries (event_id, created_at, id);

create table tournaments.players (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references core.organizations (id) on delete cascade,
  event_id uuid not null references tournaments.events (id) on delete cascade,
  entry_id uuid not null references tournaments.entries (id) on delete cascade,
  slot smallint not null check (slot in (1, 2)),
  student_id uuid references core.students (id) on delete cascade,
  guest_name text check (guest_name is null or char_length(btrim(guest_name)) between 1 and 120),
  guest_phone text check (guest_phone is null or char_length(guest_phone) <= 24),
  unique (entry_id, slot),
  check ((student_id is not null) <> (guest_name is not null))
);
-- A student takes part once in each event.
create unique index players_student_once on tournaments.players (event_id, student_id) where student_id is not null;
create index players_entry_idx on tournaments.players (entry_id);
create index players_org_idx on tournaments.players (organization_id);
create index entries_org_idx on tournaments.entries (organization_id);

alter table tournaments.events enable row level security;
alter table tournaments.entries enable row level security;
alter table tournaments.players enable row level security;
revoke all on all tables in schema tournaments from anon, authenticated;
grant all on all tables in schema tournaments to service_role;

-- ===== sign-ups: every change locks the event, so the places are never oversold =====

create function tournaments.confirmed_players(p_event uuid) returns integer
language sql stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from tournaments.players p
  join tournaments.entries e on e.id = p.entry_id
  where p.event_id = p_event and e.status = 'confirmed'
$$;

-- Moves people from the waiting list to confirmed, in order of arrival, while they fit. Callers hold the event lock.
create function tournaments.promote_waitlist(p_event uuid) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev tournaments.events;
  used integer;
  rec record;
  promoted integer := 0;
begin
  select * into ev from tournaments.events where id = p_event;
  if not found or ev.status <> 'open' then
    return 0;
  end if;
  used := tournaments.confirmed_players(p_event);
  for rec in
    select e.id, (select count(*) from tournaments.players p where p.entry_id = e.id)::int as people
    from tournaments.entries e
    where e.event_id = p_event and e.status = 'waitlist'
    order by e.created_at, e.id
  loop
    if rec.people > 0 and used + rec.people <= ev.max_participants then
      update tournaments.entries set status = 'confirmed' where id = rec.id;
      used := used + rec.people;
      promoted := promoted + 1;
    end if;
  end loop;
  return promoted;
end;
$$;

create function tournaments.audit(p_org uuid, p_actor uuid, p_email text, p_op text, p_table text, p_id uuid) returns void
language sql
security definer
set search_path = ''
as $$
  insert into core.audit_log (organization_id, user_id, user_email, op, table_name, row_count, row_ids)
  values (p_org, p_actor, p_email, p_op, p_table, 1, array[p_id])
$$;

-- Signs up one person, or a pair when the event is for pairs. p_players: [{ student_id | guest_name, guest_phone }].
-- It goes to the waiting list when the places left do not fit everybody of the entry.
create function tournaments.enroll(p_org uuid, p_event uuid, p_actor uuid, p_email text, p_players jsonb)
returns table (r_entry_id uuid, r_status text, r_player_ids uuid[])
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev tournaments.events;
  need integer := coalesce(jsonb_array_length(p_players), 0);
  st text;
  new_entry uuid;
  item jsonb;
  slot_no integer := 0;
  pid uuid;
  pids uuid[] := '{}';
  who uuid;
begin
  select * into ev from tournaments.events where id = p_event and organization_id = p_org for update;
  if not found then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;
  if ev.status <> 'open' then
    raise exception 'Tournament cancelled' using errcode = 'P0001';
  end if;
  if need < 1 or need > 2 or (need = 2 and ev.format <> 'pairs') then
    raise exception 'Invalid players' using errcode = '22023';
  end if;

  st := case when tournaments.confirmed_players(p_event) + need <= ev.max_participants then 'confirmed' else 'waitlist' end;
  insert into tournaments.entries (organization_id, event_id, status, created_by, created_by_email)
    values (p_org, p_event, st, p_actor, p_email) returning id into new_entry;

  for item in select value from jsonb_array_elements(p_players) loop
    slot_no := slot_no + 1;
    who := nullif(item ->> 'student_id', '')::uuid;
    if who is not null then
      perform 1 from core.students s where s.id = who and s.organization_id = p_org and s.active;
      if not found then
        raise exception 'Student not found' using errcode = 'P0003';
      end if;
    end if;
    insert into tournaments.players (organization_id, event_id, entry_id, slot, student_id, guest_name, guest_phone)
      values (p_org, p_event, new_entry, slot_no, who, nullif(btrim(item ->> 'guest_name'), ''), nullif(btrim(item ->> 'guest_phone'), ''))
      returning id into pid;
    pids := pids || pid;
  end loop;

  perform tournaments.audit(p_org, p_actor, p_email, 'insert', 'tournaments.entries', new_entry);
  return query select new_entry, st, pids;
end;
$$;

-- Removes one person. In a pair the other one stays, looking for a partner. Then the waiting list moves up.
create function tournaments.remove_player(p_org uuid, p_event uuid, p_actor uuid, p_email text, p_player uuid) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev_id uuid;
  ent uuid;
begin
  select id into ev_id from tournaments.events where id = p_event and organization_id = p_org for update;
  if not found then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;
  select entry_id into ent from tournaments.players where id = p_player and event_id = p_event;
  if not found then
    raise exception 'Player not found' using errcode = 'P0002';
  end if;
  delete from tournaments.players where id = p_player;
  if exists (select 1 from tournaments.players where entry_id = ent) then
    update tournaments.players set slot = 1 where entry_id = ent;
  else
    delete from tournaments.entries where id = ent;
  end if;
  perform tournaments.audit(p_org, p_actor, p_email, 'delete', 'tournaments.players', p_player);
  return tournaments.promote_waitlist(p_event);
end;
$$;

create function tournaments.remove_entry(p_org uuid, p_event uuid, p_actor uuid, p_email text, p_entry uuid) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev_id uuid;
begin
  select id into ev_id from tournaments.events where id = p_event and organization_id = p_org for update;
  if not found then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;
  delete from tournaments.entries where id = p_entry and event_id = p_event;
  if not found then
    raise exception 'Entry not found' using errcode = 'P0002';
  end if;
  perform tournaments.audit(p_org, p_actor, p_email, 'delete', 'tournaments.entries', p_entry);
  return tournaments.promote_waitlist(p_event);
end;
$$;

-- Puts two people who are looking for a partner together, in the older entry. Both must have the same status.
create function tournaments.pair_entries(p_org uuid, p_event uuid, p_actor uuid, p_email text, p_a uuid, p_b uuid) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev tournaments.events;
  ea tournaments.entries;
  eb tournaments.entries;
  keep uuid;
  drop_entry uuid;
begin
  select * into ev from tournaments.events where id = p_event and organization_id = p_org for update;
  if not found then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;
  if ev.format <> 'pairs' or p_a = p_b then
    raise exception 'Invalid pairing' using errcode = '22023';
  end if;
  select * into ea from tournaments.entries where id = p_a and event_id = p_event;
  select * into eb from tournaments.entries where id = p_b and event_id = p_event;
  if ea.id is null or eb.id is null then
    raise exception 'Entry not found' using errcode = 'P0002';
  end if;
  if ea.status <> eb.status
    or (select count(*) from tournaments.players where entry_id = ea.id) <> 1
    or (select count(*) from tournaments.players where entry_id = eb.id) <> 1 then
    raise exception 'Entries cannot be paired' using errcode = 'P0001';
  end if;
  if (ea.created_at, ea.id) <= (eb.created_at, eb.id) then
    keep := ea.id; drop_entry := eb.id;
  else
    keep := eb.id; drop_entry := ea.id;
  end if;
  update tournaments.players set entry_id = keep, slot = 2 where entry_id = drop_entry;
  delete from tournaments.entries where id = drop_entry;
  perform tournaments.audit(p_org, p_actor, p_email, 'upsert', 'tournaments.entries', keep);
  return keep;
end;
$$;

-- The admin moves an entry between confirmed and the waiting list by hand, even over the maximum.
create function tournaments.set_entry_status(p_org uuid, p_event uuid, p_actor uuid, p_email text, p_entry uuid, p_status text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev_id uuid;
begin
  if p_status not in ('confirmed', 'waitlist') then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  select id into ev_id from tournaments.events where id = p_event and organization_id = p_org for update;
  if not found then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;
  update tournaments.entries set status = p_status where id = p_entry and event_id = p_event;
  if not found then
    raise exception 'Entry not found' using errcode = 'P0002';
  end if;
  perform tournaments.audit(p_org, p_actor, p_email, 'upsert', 'tournaments.entries', p_entry);
end;
$$;

-- After the admin raises the maximum: let the waiting list move up.
create function tournaments.reconcile(p_org uuid, p_event uuid) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  ev_id uuid;
begin
  select id into ev_id from tournaments.events where id = p_event and organization_id = p_org for update;
  if not found then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;
  return tournaments.promote_waitlist(p_event);
end;
$$;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'tournaments.confirmed_players(uuid)',
    'tournaments.promote_waitlist(uuid)',
    'tournaments.audit(uuid, uuid, text, text, text, uuid)',
    'tournaments.enroll(uuid, uuid, uuid, text, jsonb)',
    'tournaments.remove_player(uuid, uuid, uuid, text, uuid)',
    'tournaments.remove_entry(uuid, uuid, uuid, text, uuid)',
    'tournaments.pair_entries(uuid, uuid, uuid, text, uuid, uuid)',
    'tournaments.set_entry_status(uuid, uuid, uuid, text, uuid, text)',
    'tournaments.reconcile(uuid, uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end $$;

-- ===== posters =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tournament-posters', 'tournament-posters', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy tournament_posters_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'tournament-posters'
    and (storage.foldername(name))[1] = (select private.current_org())::text
    and (select private.is_admin())
  );
create policy tournament_posters_update on storage.objects for update to authenticated
  using (
    bucket_id = 'tournament-posters'
    and (storage.foldername(name))[1] = (select private.current_org())::text
    and (select private.is_admin())
  );
create policy tournament_posters_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'tournament-posters'
    and (storage.foldername(name))[1] = (select private.current_org())::text
    and (select private.is_admin())
  );

-- Expose the schema through the API (the list keeps the ones that were already exposed).
alter role authenticator set pgrst.db_schemas = 'public, graphql_public, core, classes, payments, tournaments';
notify pgrst, 'reload config';
notify pgrst, 'reload schema';
