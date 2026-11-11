-- Replays of non-idempotent API requests (for example registering a payment) must not create a second row.
-- The API stores the answer under the Idempotency-Key the client sent and returns it again on a retry.
create table core.idempotency_keys (
  organization_id uuid not null references core.organizations (id) on delete cascade,
  user_id uuid not null,
  key text not null check (char_length(key) between 8 and 128),
  request_hash text not null,
  status integer,
  response jsonb,
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id, key)
);
create index idempotency_keys_created_at on core.idempotency_keys (created_at);

-- Only the service role (the API) reads and writes it: no policy exists, so row level security denies everybody else.
alter table core.idempotency_keys enable row level security;
revoke all on core.idempotency_keys from anon, authenticated;
grant all on core.idempotency_keys to service_role;
