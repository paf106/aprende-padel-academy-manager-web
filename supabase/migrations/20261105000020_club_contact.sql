-- More amenities (shop, lockers, changing rooms, wifi; "showers" now means only showers) and the contact links of a venue.
alter table core.clubs drop constraint if exists clubs_amenities_check;

-- The old "Vestuarios y duchas" becomes both changing rooms and showers.
update core.clubs set amenities = array_append(amenities, 'changing_rooms')
  where 'showers' = any (amenities) and not ('changing_rooms' = any (amenities));

alter table core.clubs
  add constraint clubs_amenities_check check (
    amenities <@ array['free_parking', 'showers', 'changing_rooms', 'lockers', 'cafe', 'shop', 'racket_rental', 'wifi', 'football7', 'tennis', 'pool', 'gym']
  ),
  add column phone text not null default '' check (char_length(phone) <= 24),
  add column website text not null default '' check (website = '' or website ~ '^https://[^[:space:]]+$'),
  add column maps_url text not null default '' check (maps_url = '' or maps_url ~ '^https://[^[:space:]]+$');
