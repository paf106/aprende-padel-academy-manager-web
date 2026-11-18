-- Venue information shown in the app: amenities (a fixed list) and opening hours per weekday (up to 2 ranges each).
alter table core.clubs
  add column amenities text[] not null default '{}'
    check (amenities <@ array['free_parking', 'showers', 'cafe', 'racket_rental', 'football7', 'tennis', 'pool', 'gym']),
  add column opening_hours jsonb not null default '{}'::jsonb
    check (jsonb_typeof(opening_hours) = 'object');
