-- A rate limiter that every server instance shares. The in-memory limiter of the API only counts per instance, so it
-- does not hold on serverless; failed logins and failed API authentications are counted here instead.
create table private.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);
revoke all on private.rate_limits from public, anon, authenticated;

-- Counts one hit and says whether it is within the limit. The window restarts when it has passed.
create function public.rate_limit_hit(p_key text, p_window_seconds integer, p_max integer)
returns table (allowed boolean, remaining integer, reset_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_hits integer;
  row_start timestamptz;
begin
  if p_key is null or length(p_key) > 200 or p_window_seconds < 1 or p_max < 1 then
    raise exception 'Invalid rate limit arguments' using errcode = '22023';
  end if;
  insert into private.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end,
        hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end
  returning r.hits, r.window_start into row_hits, row_start;
  -- Old rows are dropped now and then so the table stays small.
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;
  return query select row_hits <= p_max,
    greatest(0, p_max - row_hits),
    greatest(1, ceil(extract(epoch from (row_start + make_interval(secs => p_window_seconds) - now())))::integer);
end;
$$;
revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

notify pgrst, 'reload schema';
