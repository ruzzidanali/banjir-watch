-- Read API: nearest ordering, approximate flag and jitter, stale after 2 h, summary counts,
-- anon may run the read functions and nothing else. Uses a fake state TST. Rolled back.
begin;
insert into banjir_watch.states values ('TST', 'Ujian', 'Test', 1.5, 100.5);
insert into banjir_watch.district_centres values ('TST', 'Pusat', 1.05, 100.05), ('TST', 'Hulu', 6.0, 100.05);
insert into banjir_watch.stations (jps_id, name, district, state_code, alert, warning, danger, first_seen, last_seen) values
  ('TT1', 'Sg. Dekat',  'Tiada',  'TST', 2, 3, 4, now(), now()),   -- exact, ~0.1 km
  ('TT2', 'Sg. Jauh',   'Tiada',  'TST', 2, 3, 4, now(), now()),   -- exact, ~22 km, stale
  ('TT3', 'Sg. Anggar', 'Pusat',  'TST', 2, 3, 4, now(), now()),   -- approx at district centre, ~7.8 km
  ('TT4', 'Sg. Salah',  'Hulu',   'TST', null, null, null, now(), now()),  -- pin 255 km from its district centre: approx
  ('TT5', 'Sg. Senyap', 'Tiada',  'TST', 2, 3, 4, now(), now());         -- last said Bahaya 3 days ago
insert into banjir_watch.station_coords (jps_id, lat, lon) values ('TT1', 1.001, 100.0), ('TT2', 1.2, 100.0), ('TT4', 3.7, 100.05);
insert into banjir_watch.readings values
  ('TT1', now() - interval '10 minutes', 4.5), ('TT2', now() - interval '3 hours', 1.0),
  ('TT3', now() - interval '10 minutes', 2.5), ('TT5', now() - interval '3 days', 5.0), ('TT1', now() - interval '5 days', 1.0), ('TT1', now() - interval '9 days', 1.0);
select banjir_watch.refresh_latest();

do $$
declare
  r record;
  ids text;
  n int;
begin
  select string_agg(jps_id, ',' order by distance_km) into ids from banjir_watch.stations_near(1.0, 100.0, 3);
  if ids <> 'TT1,TT3,TT2' then raise exception 'nearest order: %', ids; end if;
  select * into r from banjir_watch.stations_near(1.0, 100.0, 3) where jps_id = 'TT3';
  if not r.approx or abs(r.distance_km - 7.86) > 0.2 then raise exception 'approx distance from centre: %', r; end if;
  if abs(r.lat - 1.05) > 0.0101 or abs(r.lon - 100.05) > 0.0101 then raise exception 'jitter too large: %', r; end if;
  select * into r from banjir_watch.stations_near(1.0, 100.0, 3) where jps_id = 'TT1';
  if r.approx or r.lat <> 1.001 or r.stale or r.status <> 'danger' then raise exception 'exact station: %', r; end if;

  -- jitter is the same every call
  if (select lat from banjir_watch.map_points() where jps_id = 'TT3') <> (select lat from banjir_watch.map_points() where jps_id = 'TT3')
    then raise exception 'jitter not stable'; end if;
  if not (select approx from banjir_watch.map_points() where jps_id = 'TT4') then raise exception 'far-off pin trusted'; end if;
  if not (select stale from banjir_watch.map_points() where jps_id = 'TT2') then raise exception 'TT2 should be stale'; end if;

  select * into r from banjir_watch.summary() where state_code = 'TST';
  -- TT5 last said Bahaya 3 days ago and TT2 Normal 3 hours ago: both stale, neither counted by status
  if r.total <> 5 or r.danger <> 1 or r.alert <> 1 or r.normal <> 0 or r.no_threshold <> 1 or r.stale <> 3 then
    raise exception 'summary: %', r; end if;

  select string_agg(jps_id, ',' order by ord) into ids from (select jps_id, row_number() over () ord from banjir_watch.stations_in('tst')) z;
  if ids not like 'TT1,TT3,%' then raise exception 'stations_in order: %', ids; end if;

  select * into r from banjir_watch.station_detail('TT1');
  if r.state_name_ms <> 'Ujian' or r.danger <> 4 or r.level <> 4.5 then raise exception 'detail: %', r; end if;
  select count(*) into n from banjir_watch.station_history('TT1', 24);
  if n <> 1 then raise exception 'history 24h: %', n; end if;
  select count(*) into n from banjir_watch.station_history('TT1', 100000);
  if n <> 2 then raise exception 'history capped at 7 days: %', n; end if;

  select * into r from banjir_watch.health();
  if r.healthy is null then raise exception 'health: %', r; end if;
  if (select count(*) from banjir_watch.stations_near(1.0, 100.0, 9999)) > 50 then raise exception 'n not capped'; end if;
end $$;

-- anon: read functions yes, tables and helpers no
set local role anon;
do $$
begin
  perform count(*) from banjir_watch.map_points();
  perform count(*) from banjir_watch.summary();
  begin
    perform count(*) from banjir_watch.stations;
    raise exception 'anon could read a table';
  exception when insufficient_privilege then null;
  end;
  begin
    perform count(*) from banjir_watch._located();
    raise exception 'anon could run a helper';
  exception when insufficient_privilege then null;
  end;
  begin
    perform banjir_watch.ingest();
    raise exception 'anon could run ingest';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select 'ok' as result;
rollback;
