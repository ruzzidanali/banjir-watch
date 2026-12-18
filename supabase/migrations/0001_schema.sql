-- Banjir Watch: schema, tables and the InfoBanjir page parser.
-- (Applied to Dev Data as banjir_watch_0001_schema + banjir_watch_0001b_text_station_key; this file is the combined result.)
-- Lives in the shared "Dev Data" Supabase project under its own schema. The website never reads
-- tables directly: it calls security-definer read functions (0003), so anon gets no table grants.

create schema if not exists banjir_watch;

create table banjir_watch.states (
  state_code text primary key,
  name_ms    text not null,
  name_en    text not null,
  lat        double precision not null,
  lon        double precision not null
);

insert into banjir_watch.states values
  ('PLS', 'Perlis',              'Perlis',              6.4400, 100.1985),
  ('KDH', 'Kedah',               'Kedah',               6.1184, 100.3685),
  ('PNG', 'Pulau Pinang',        'Penang',              5.4141, 100.3288),
  ('PRK', 'Perak',               'Perak',               4.5975, 101.0901),
  ('SEL', 'Selangor',            'Selangor',            3.0733, 101.5185),
  ('WLH', 'WP Kuala Lumpur',     'Kuala Lumpur',        3.1390, 101.6869),
  ('NSN', 'Negeri Sembilan',     'Negeri Sembilan',     2.7297, 101.9381),
  ('MLK', 'Melaka',              'Malacca',             2.1896, 102.2501),
  ('JHR', 'Johor',               'Johor',               1.4927, 103.7414),
  ('PHG', 'Pahang',              'Pahang',              3.8077, 103.3260),
  ('TRG', 'Terengganu',          'Terengganu',          5.3296, 103.1370),
  ('KEL', 'Kelantan',            'Kelantan',            6.1254, 102.2381),
  ('SRK', 'Sarawak',             'Sarawak',             1.5535, 110.3593),
  ('SAB', 'Sabah',               'Sabah',               5.9804, 116.0735),
  ('WLP', 'WP Labuan',           'Labuan',              5.2831, 115.2308);

-- One row per JPS station. Key = JPS's graph id (stationid= in the row's link, e.g. 27598 or _TSET0074):
-- every station has one, while the printed Station ID is empty for about 1 in 8.
create table banjir_watch.stations (
  jps_id       text primary key,
  station_code text,
  name         text not null,
  district     text,
  state_code   text not null references banjir_watch.states,
  main_basin   text,
  sub_basin    text,
  normal       numeric(9,3),
  alert        numeric(9,3),
  warning      numeric(9,3),
  danger       numeric(9,3),
  first_seen   timestamptz not null default now(),
  last_seen    timestamptz not null default now()
);
create index stations_state_idx on banjir_watch.stations (state_code, district);

-- Water level history (kept 7 days). One row per station per JPS timestamp.
create table banjir_watch.readings (
  jps_id      text not null references banjir_watch.stations on delete cascade,
  observed_at timestamptz not null,
  level       numeric(9,3),
  primary key (jps_id, observed_at)
);

-- Newest reading per station with status and trend, rebuilt by ingest().
create table banjir_watch.latest (
  jps_id      text primary key references banjir_watch.stations on delete cascade,
  observed_at timestamptz,
  level       numeric(9,3),
  status      text not null check (status in ('normal','alert','warning','danger','none','unknown')),
  trend       text not null check (trend in ('rising','falling','steady','unknown')),
  change_1h   numeric(9,3),
  updated_at  timestamptz not null default now()
);

-- Exact coordinates (seeded from the 2024 data.gov.my station list, plus hand corrections).
create table banjir_watch.station_coords (
  jps_id text primary key,
  lat    double precision not null,
  lon    double precision not null,
  source text not null default 'datagovmy-2024'
);

-- Approximate fallback: the centre (main town) of each district, as InfoBanjir spells it.
create table banjir_watch.district_centres (
  state_code text not null references banjir_watch.states,
  district   text not null,
  lat        double precision not null,
  lon        double precision not null,
  primary key (state_code, district)
);

-- Fetch bookkeeping (private).
create table banjir_watch.fetch_requests (
  request_id   bigint primary key,
  state_code   text not null,
  requested_at timestamptz not null default now()
);

create table banjir_watch.fetch_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  state_code  text not null,
  http_status int,
  rows_parsed int,
  error       text
);
create index fetch_log_at_idx on banjir_watch.fetch_log (at);

-- "23.55", " -", "N/A", "-9999" → numeric or null.
create or replace function banjir_watch.num(t text)
returns numeric
language sql immutable
set search_path = pg_catalog
as $$
  select case
    when m is null then null
    when m::numeric <= -9999 then null
    else m::numeric
  end
  from (select substring(regexp_replace(coalesce(t, ''), '<[^>]*>', '', 'g') from '-?[0-9]+(?:\.[0-9]+)?') as m) x;
$$;

create or replace function banjir_watch.html_text(t text)
returns text
language sql immutable
set search_path = pg_catalog
as $$
  select nullif(trim(replace(replace(replace(replace(regexp_replace(coalesce(t, ''), '<[^>]*>', '', 'g'),
    '&amp;', '&'), '&#038;', '&'), '&#039;', ''''), '&quot;', '"')), '');
$$;

-- One InfoBanjir state page → its station rows. A page that has changed shape gives 0 rows, never an error.
create or replace function banjir_watch.parse_state_page(html text)
returns table (
  jps_id text, station_code text, name text, district text, main_basin text, sub_basin text,
  observed_at timestamptz, level numeric, normal numeric, alert numeric, warning numeric, danger numeric
)
language sql immutable
set search_path = banjir_watch, pg_catalog
as $$
  with pieces as (
    select p
    from unnest(string_to_array(regexp_replace(coalesce(html, ''), '\s+', ' ', 'g'), $s$<tr class='item'>$s$)) with ordinality as t(p, i)
    where i > 1
  ),
  cells as (
    select
      substring(p from $r$stationid=([A-Za-z0-9_.-]+)$r$)                as gid,
      substring(p from $r$data-th='Station ID'>([^<]*)<$r$)              as code,
      substring(p from $r$data-th='Station Name'>([^<]*)<$r$)            as nm,
      substring(p from $r$data-th='District'>([^<]*)<$r$)                as dist,
      substring(p from $r$data-th='Main Basin[^']*'>([^<]*)<$r$)         as mb,
      substring(p from $r$data-th='Sub River Basin[^']*'>([^<]*)<$r$)    as sb,
      substring(p from $r$data-th='Last Update'>([^<]*)<$r$)             as upd,
      substring(p from $r$data-th='wl'>(.*?)</td>$r$)                    as wl,
      substring(p from $r$data-th='Normal'>([^<]*)<$r$)                  as n,
      substring(p from $r$data-th='Alert'>([^<]*)<$r$)                   as a,
      substring(p from $r$data-th='Warning'>([^<]*)<$r$)                 as w,
      substring(p from $r$data-th='Danger'>([^<]*)<$r$)                  as d
    from pieces
  )
  select
    gid,
    html_text(code),
    html_text(nm),
    html_text(dist),
    html_text(mb),
    html_text(sb),
    case when upd ~ '^\s*[0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2}'
      then (regexp_replace(trim(upd), '^([0-9]{2})/([0-9]{2})/([0-9]{4}) ([0-9]{2}:[0-9]{2}).*$', '\3-\2-\1 \4') || ':00+08')::timestamptz
    end,
    num(wl), num(n), num(a), num(w), num(d)
  from cells
  where gid is not null and html_text(nm) is not null;
$$;

-- Access: nothing is readable by the website directly.
revoke all on all tables in schema banjir_watch from public, anon, authenticated;
revoke all on all functions in schema banjir_watch from public, anon, authenticated;
grant usage on schema banjir_watch to anon, authenticated;

alter table banjir_watch.states           enable row level security;
alter table banjir_watch.stations         enable row level security;
alter table banjir_watch.readings         enable row level security;
alter table banjir_watch.latest           enable row level security;
alter table banjir_watch.station_coords   enable row level security;
alter table banjir_watch.district_centres enable row level security;
alter table banjir_watch.fetch_requests   enable row level security;
alter table banjir_watch.fetch_log        enable row level security;
