-- district_risk(): districts with at least one river at Waspada or worse right now, worst first.
-- Old readings (over 2 h) never count. Uses a fake state TST. Rolled back.
begin;
insert into banjir_watch.states values ('TST', 'Ujian', 'Test', 1.5, 100.5);
insert into banjir_watch.district_centres values ('TST', 'Hilir', 1.1, 100.1), ('TST', 'Hulu', 1.9, 100.9), ('TST', 'Tenang', 1.4, 100.4);
insert into banjir_watch.stations (jps_id, name, district, state_code, alert, warning, danger, first_seen, last_seen) values
  ('TD1', 'Sg. Satu',  'Hilir',  'TST', 2, 3, 4, now(), now()),   -- Bahaya
  ('TD2', 'Sg. Dua',   'Hilir',  'TST', 2, 3, 4, now(), now()),   -- Waspada
  ('TD3', 'Sg. Tiga',  'Hilir',  'TST', 2, 3, 4, now(), now()),   -- Normal
  ('TD4', 'Sg. Empat', 'Hulu',   'TST', 2, 3, 4, now(), now()),   -- Amaran
  ('TD5', 'Sg. Lima',  'Tenang', 'TST', 2, 3, 4, now(), now()),   -- Bahaya but 3 days old: must not count
  ('TD6', 'Sg. Enam',  'Tenang', 'TST', 2, 3, 4, now(), now());   -- Normal
insert into banjir_watch.readings values
  ('TD1', now() - interval '10 minutes', 4.2), ('TD2', now() - interval '10 minutes', 2.1),
  ('TD3', now() - interval '10 minutes', 1.0), ('TD4', now() - interval '20 minutes', 3.3),
  ('TD4', now() - interval '80 minutes', 3.0),
  ('TD5', now() - interval '3 days', 5.0),     ('TD6', now() - interval '10 minutes', 1.0);
select banjir_watch.refresh_latest();

do $$
declare
  r record;
  ids text;
begin
  select string_agg(district, ',' order by ord) into ids
  from (select district, row_number() over () ord from banjir_watch.district_risk() where state_code = 'TST') z;
  if ids is distinct from 'Hilir,Hulu' then raise exception 'districts / order: %', ids; end if;

  select * into r from banjir_watch.district_risk() where state_code = 'TST' and district = 'Hilir';
  if r.worst <> 'danger' or r.raised <> 2 or r.total <> 3 then raise exception 'Hilir: %', r; end if;
  if r.lat <> 1.1 or r.lon <> 100.1 or r.state_name_ms <> 'Ujian' then raise exception 'Hilir place: %', r; end if;
  if jsonb_array_length(r.rivers) <> 2 or r.rivers->0->>'name' <> 'Sg. Satu' or r.rivers->0->>'status' <> 'danger'
    then raise exception 'Hilir rivers should list the raised ones, worst first: %', r.rivers; end if;

  select * into r from banjir_watch.district_risk() where state_code = 'TST' and district = 'Hulu';
  if r.worst <> 'warning' or r.rising <> 1 then raise exception 'Hulu: %', r; end if;
end $$;

set local role anon;
select count(*) from banjir_watch.district_risk();
reset role;
select 'ok' as result;
rollback;
