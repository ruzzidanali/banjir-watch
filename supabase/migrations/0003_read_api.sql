-- Banjir Watch read API. Everything the website reads goes through these functions.
-- Location: exact pin from station_coords when it lies within 150 km of the station's district
-- centre (old data has a few wrong pins), otherwise the district centre with a small fixed
-- offset per station (approximate), otherwise the state centre (approximate).
-- A reading older than 2 hours is stale.
-- (Applied live as banjir_watch_0003_read_api + banjir_watch_0003b_review_fixes; this file is the combined result.)

create or replace function banjir_watch._located()
returns table (jps_id text, lat float8, lon float8, base_lat float8, base_lon float8, approx boolean)
language sql stable
set search_path = banjir_watch, pg_catalog
as $$
  with x as (
    select s.jps_id, c.lat clat, c.lon clon, dc.lat dlat, dc.lon dlon, st.lat slat, st.lon slon
    from stations s
    join states st on st.state_code = s.state_code
    left join station_coords c on c.jps_id = s.jps_id
    left join district_centres dc on dc.state_code = s.state_code and lower(dc.district) = lower(trim(s.district))
  ), y as (
    select x.*,
      (x.clat is not null and (x.dlat is null or
        111.2 * sqrt(power(x.clat - x.dlat, 2) + power((x.clon - x.dlon) * cos(radians(x.clat)), 2)) <= 150)) exact
    from x
  )
  select y.jps_id,
    case when y.exact then y.clat else coalesce(y.dlat, y.slat) + ((abs(hashtext(y.jps_id)) % 2001) - 1000) / 100000.0 end,
    case when y.exact then y.clon else coalesce(y.dlon, y.slon) + ((abs(hashtext(y.jps_id || '#')) % 2001) - 1000) / 100000.0 end,
    case when y.exact then y.clat else coalesce(y.dlat, y.slat) end,
    case when y.exact then y.clon else coalesce(y.dlon, y.slon) end,
    not y.exact
  from y;
$$;

create or replace function banjir_watch._severity(status text)
returns int
language sql immutable
set search_path = pg_catalog
as $$
  select case status when 'danger' then 4 when 'warning' then 3 when 'alert' then 2 when 'normal' then 1 else 0 end;
$$;

-- Every station with a position and its latest state, for the map.
create or replace function banjir_watch.map_points()
returns table (jps_id text, name text, district text, state_code text, lat float8, lon float8, approx boolean,
               level numeric, status text, trend text, observed_at timestamptz, stale boolean)
language sql stable security definer
set search_path = banjir_watch, pg_catalog
as $$
  select s.jps_id, s.name, s.district, s.state_code, l.lat, l.lon, l.approx,
         t.level, coalesce(t.status, 'unknown'), coalesce(t.trend, 'unknown'), t.observed_at,
         (t.observed_at is null or t.observed_at < now() - interval '2 hours')
  from stations s
  join _located() l on l.jps_id = s.jps_id
  left join latest t on t.jps_id = s.jps_id
  order by case when t.observed_at >= now() - interval '2 hours' then _severity(t.status) else 0 end desc, s.name;
$$;

-- Nearest stations to a point. Approximate stations are measured from their district centre.
create or replace function banjir_watch.stations_near(p_lat float8, p_lon float8, p_n int default 10)
returns table (jps_id text, name text, district text, state_code text, lat float8, lon float8, approx boolean,
               distance_km float8, level numeric, status text, trend text, change_1h numeric,
               observed_at timestamptz, stale boolean, normal numeric, alert numeric, warning numeric, danger numeric)
language sql stable security definer
set search_path = banjir_watch, pg_catalog
as $$
  select s.jps_id, s.name, s.district, s.state_code, l.lat, l.lon, l.approx,
         round((2 * 6371 * asin(sqrt(
           power(sin(radians(l.base_lat - p_lat) / 2), 2) +
           cos(radians(p_lat)) * cos(radians(l.base_lat)) * power(sin(radians(l.base_lon - p_lon) / 2), 2)
         )))::numeric, 2)::float8 as d,
         t.level, coalesce(t.status, 'unknown'), coalesce(t.trend, 'unknown'), t.change_1h, t.observed_at,
         (t.observed_at is null or t.observed_at < now() - interval '2 hours'),
         s.normal, s.alert, s.warning, s.danger
  from stations s
  join _located() l on l.jps_id = s.jps_id
  left join latest t on t.jps_id = s.jps_id
  order by d, l.approx, s.name
  limit least(greatest(coalesce(p_n, 10), 1), 50);
$$;

-- Stations of one state, worst first.
create or replace function banjir_watch.stations_in(p_state text)
returns table (jps_id text, name text, district text, main_basin text, level numeric, status text, trend text,
               change_1h numeric, observed_at timestamptz, stale boolean, approx boolean,
               normal numeric, alert numeric, warning numeric, danger numeric)
language sql stable security definer
set search_path = banjir_watch, pg_catalog
as $$
  select s.jps_id, s.name, s.district, s.main_basin, t.level, coalesce(t.status, 'unknown'), coalesce(t.trend, 'unknown'),
         t.change_1h, t.observed_at, (t.observed_at is null or t.observed_at < now() - interval '2 hours'), l.approx,
         s.normal, s.alert, s.warning, s.danger
  from stations s
  join _located() l on l.jps_id = s.jps_id
  left join latest t on t.jps_id = s.jps_id
  where s.state_code = upper(p_state)
  order by case when t.observed_at >= now() - interval '2 hours' then _severity(t.status) else 0 end desc, t.change_1h desc nulls last, s.district, s.name;
$$;

create or replace function banjir_watch.station_detail(p_id text)
returns table (jps_id text, station_code text, name text, district text, state_code text, state_name_ms text, state_name_en text,
               main_basin text, sub_basin text, normal numeric, alert numeric, warning numeric, danger numeric,
               lat float8, lon float8, approx boolean, level numeric, status text, trend text, change_1h numeric,
               observed_at timestamptz, stale boolean)
language sql stable security definer
set search_path = banjir_watch, pg_catalog
as $$
  select s.jps_id, s.station_code, s.name, s.district, s.state_code, st.name_ms, st.name_en, s.main_basin, s.sub_basin,
         s.normal, s.alert, s.warning, s.danger, l.lat, l.lon, l.approx,
         t.level, coalesce(t.status, 'unknown'), coalesce(t.trend, 'unknown'), t.change_1h, t.observed_at,
         (t.observed_at is null or t.observed_at < now() - interval '2 hours')
  from stations s
  join states st on st.state_code = s.state_code
  join _located() l on l.jps_id = s.jps_id
  left join latest t on t.jps_id = s.jps_id
  where s.jps_id = p_id;
$$;

-- Readings for the chart; at most 7 days.
create or replace function banjir_watch.station_history(p_id text, p_hours int default 24)
returns table (observed_at timestamptz, level numeric)
language sql stable security definer
set search_path = banjir_watch, pg_catalog
as $$
  select r.observed_at, r.level from readings r
  where r.jps_id = p_id and r.observed_at >= now() - make_interval(hours => least(greatest(coalesce(p_hours, 24), 1), 168))
  order by r.observed_at;
$$;

-- Counts per state for the home page. Statuses and rising count fresh readings only (2 h); old ones are 'stale'.
create or replace function banjir_watch.summary()
returns table (state_code text, name_ms text, name_en text, total int, danger int, warning int, alert int,
               normal int, no_threshold int, unknown int, stale int, rising int)
language sql stable security definer
set search_path = banjir_watch, pg_catalog
as $$
  select st.state_code, st.name_ms, st.name_en,
         count(s.jps_id)::int,
         count(*) filter (where t.status = 'danger' and t.observed_at >= now() - interval '2 hours')::int,
         count(*) filter (where t.status = 'warning' and t.observed_at >= now() - interval '2 hours')::int,
         count(*) filter (where t.status = 'alert' and t.observed_at >= now() - interval '2 hours')::int,
         count(*) filter (where t.status = 'normal' and t.observed_at >= now() - interval '2 hours')::int,
         count(*) filter (where t.status = 'none')::int,
         count(*) filter (where s.jps_id is not null and coalesce(t.status, 'unknown') = 'unknown')::int,
         count(*) filter (where s.jps_id is not null and (t.observed_at is null or t.observed_at < now() - interval '2 hours'))::int,
         count(*) filter (where t.trend = 'rising' and t.observed_at >= now() - interval '2 hours')::int
  from states st
  left join stations s on s.state_code = st.state_code
  left join latest t on t.jps_id = s.jps_id
  group by st.state_code, st.name_ms, st.name_en
  order by count(*) filter (where t.status in ('danger', 'warning', 'alert') and t.observed_at >= now() - interval '2 hours') desc, st.name_ms;
$$;

-- Is the data flowing? healthy = a successful state fetch in the last 45 minutes.
create or replace function banjir_watch.health()
returns table (last_ok_at timestamptz, newest_reading timestamptz, states_ok int, healthy boolean)
language sql stable security definer
set search_path = banjir_watch, pg_catalog
as $$
  select (select max(at) from fetch_log where error is null and rows_parsed > 0),
         (select max(observed_at) from latest),
         (select count(distinct state_code)::int from fetch_log where error is null and rows_parsed > 0 and at > now() - interval '45 minutes'),
         coalesce((select max(at) from fetch_log where error is null and rows_parsed > 0) > now() - interval '45 minutes', false);
$$;

revoke all on function banjir_watch._located(), banjir_watch._severity(text) from public, anon, authenticated;
revoke all on function banjir_watch.map_points(), banjir_watch.stations_near(float8, float8, int), banjir_watch.stations_in(text),
  banjir_watch.station_detail(text), banjir_watch.station_history(text, int), banjir_watch.summary(), banjir_watch.health()
from public;
grant execute on function banjir_watch.map_points(), banjir_watch.stations_near(float8, float8, int), banjir_watch.stations_in(text),
  banjir_watch.station_detail(text), banjir_watch.station_history(text, int), banjir_watch.summary(), banjir_watch.health()
to anon, authenticated;
