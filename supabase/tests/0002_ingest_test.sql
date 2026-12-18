-- ingest(): parse finished responses, keep history without duplicates, compute status and trend,
-- log failures, keep pending requests. Uses fake rows in net._http_response. Rolled back.
begin;
do $$
declare
  page1 text := $h$<tbody><tr class='item'><td data-th='Station ID'>0270231WL</td><td data-th='Station Name'>Sg. Ujian A</td><td data-th='District'>Alor Gajah</td><td data-th='Main Basin (mm)'>Sungai Linggi</td><td data-th='Sub River Basin (mm)'>Sg. Linggi</td><td data-th='Last Update'>18/12/2026 08:00</td><td data-th='wl'> <a href='/index.php/wl-graph/?stationid=T1'> 24.10</a></td><td data-th='Normal'>23.00</td><td data-th='Alert'>24.20</td><td data-th='Warning'>24.50</td><td data-th='Danger'>25.00</td></tr>
<tr class='item'><td data-th='Station ID'></td><td data-th='Station Name'>Sg. Ujian B</td><td data-th='District'>Jasin</td><td data-th='Main Basin (mm)'>Sungai Melaka</td><td data-th='Sub River Basin (mm)'>Sg. X</td><td data-th='Last Update'>18/12/2026 08:00</td><td data-th='wl'> <a href='/index.php/wl-graph/?stationid=T2'> 1.00</a></td><td data-th='Normal'>-</td><td data-th='Alert'>-</td><td data-th='Warning'>-</td><td data-th='Danger'>-</td></tr></tbody>$h$;
  page2 text := replace(replace(page1, '18/12/2026 08:00', '18/12/2026 09:00'), '> 24.10<', '> 24.20<');
  r record;
  n int;
begin
  -- first fetch: MLK ok
  insert into net._http_response (id, status_code, content, timed_out) values (990001, 200, page1, false);
  insert into banjir_watch.fetch_requests values (990001, 'MLK', '2026-12-18 08:02+08');
  -- KDH failed, PRK not answered yet (2 min old)
  insert into net._http_response (id, status_code, content, timed_out, error_msg) values (990002, 500, 'oops', false, null);
  insert into banjir_watch.fetch_requests values (990002, 'KDH', '2026-12-18 08:02+08');
  insert into banjir_watch.fetch_requests values (990003, 'PRK', '2026-12-18 08:02+08');
  perform banjir_watch.ingest('2026-12-18 08:04+08');

  select count(*) into n from banjir_watch.stations where jps_id in ('T1','T2');
  if n <> 2 then raise exception 'stations not stored (%).', n; end if;
  select * into r from banjir_watch.stations where jps_id = 'T1';
  if r.state_code <> 'MLK' or r.danger <> 25.00 or r.district <> 'Alor Gajah' then raise exception 'station fields: %', r; end if;
  select * into r from banjir_watch.latest where jps_id = 'T1';
  if r.status <> 'normal' or r.level <> 24.10 or r.trend <> 'unknown' then raise exception 'latest T1 first: %', r; end if;
  select * into r from banjir_watch.latest where jps_id = 'T2';
  if r.status <> 'none' then raise exception 'no thresholds should be none: %', r; end if;
  if not exists (select 1 from banjir_watch.fetch_log where state_code = 'KDH' and http_status = 500 and error is not null) then raise exception 'KDH failure not logged'; end if;
  if not exists (select 1 from banjir_watch.fetch_requests where request_id = 990003) then raise exception 'pending PRK request was dropped'; end if;
  if exists (select 1 from banjir_watch.fetch_requests where request_id in (990001, 990002)) then raise exception 'finished requests not cleared'; end if;
  if not exists (select 1 from banjir_watch.fetch_log where state_code = 'MLK' and rows_parsed = 2 and error is null) then raise exception 'MLK success not logged'; end if;

  -- same reading again: no duplicate history
  insert into net._http_response (id, status_code, content, timed_out) values (990004, 200, page1, false);
  insert into banjir_watch.fetch_requests values (990004, 'MLK', '2026-12-18 08:17+08');
  perform banjir_watch.ingest('2026-12-18 08:19+08');
  select count(*) into n from banjir_watch.readings where jps_id = 'T1';
  if n <> 1 then raise exception 'duplicate reading stored (%).', n; end if;

  -- one hour later, +0.10 m and past the alert level: rising, alert
  insert into net._http_response (id, status_code, content, timed_out) values (990005, 200, page2, false);
  insert into banjir_watch.fetch_requests values (990005, 'MLK', '2026-12-18 09:02+08');
  perform banjir_watch.ingest('2026-12-18 09:04+08');
  select * into r from banjir_watch.latest where jps_id = 'T1';
  if r.status <> 'alert' or r.trend <> 'rising' or r.change_1h <> 0.10 or r.observed_at <> '2026-12-18 09:00+08'::timestamptz then raise exception 'latest T1 after rise: %', r; end if;

  -- a page that changed shape: logged as an error, old data kept
  insert into net._http_response (id, status_code, content, timed_out) values (990006, 200, '<html>new design</html>', false);
  insert into banjir_watch.fetch_requests values (990006, 'MLK', '2026-12-18 09:17+08');
  perform banjir_watch.ingest('2026-12-18 09:19+08');
  if not exists (select 1 from banjir_watch.fetch_log where state_code = 'MLK' and rows_parsed = 0 and error like '%0 rows%') then raise exception 'empty parse not logged'; end if;
  if (select level from banjir_watch.latest where jps_id = 'T1') <> 24.20 then raise exception 'old data lost after a bad page'; end if;

  -- the PRK request never answered: given up after 10 minutes and logged
  perform banjir_watch.ingest('2026-12-18 08:20+08');
  if exists (select 1 from banjir_watch.fetch_requests where request_id = 990003) then raise exception 'stuck request kept forever'; end if;
  if not exists (select 1 from banjir_watch.fetch_log where state_code = 'PRK' and error like '%no response%') then raise exception 'stuck request not logged'; end if;

  -- status boundaries (level, alert, warning, danger)
  if banjir_watch.status_of(25.00, 24.20, 24.50, 25.00) <> 'danger' then raise exception 'danger boundary'; end if;
  if banjir_watch.status_of(24.50, 24.20, 24.50, 25.00) <> 'warning' then raise exception 'warning boundary'; end if;
  if banjir_watch.status_of(24.19, 24.20, 24.50, 25.00) <> 'normal' then raise exception 'normal boundary'; end if;
  if banjir_watch.status_of(null, 24.20, 24.50, 25.00) <> 'unknown' then raise exception 'null level'; end if;
  if banjir_watch.status_of(5, null, null, null) <> 'none' then raise exception 'no thresholds'; end if;

  -- one malformed page (impossible date) must not stop other states
  insert into net._http_response (id, status_code, content, timed_out) values
    (990007, 200, replace(page1, '18/12/2026 08:00', '31/02/2026 08:00'), false),
    (990008, 200, replace(replace(page2, 'stationid=T1', 'stationid=T9'), 'stationid=T2', 'stationid=T8'), false);
  insert into banjir_watch.fetch_requests values (990007, 'KDH', '2026-12-18 09:32+08'), (990008, 'JHR', '2026-12-18 09:32+08');
  perform banjir_watch.ingest('2026-12-18 09:34+08');
  if not exists (select 1 from banjir_watch.stations where jps_id = 'T9') then raise exception 'good state lost because of a bad one'; end if;
  if not exists (select 1 from banjir_watch.fetch_log where state_code = 'KDH' and error like 'ingest failed%') then raise exception 'bad page not logged'; end if;
  if exists (select 1 from banjir_watch.fetch_requests where request_id in (990007, 990008)) then raise exception 'bad request left to fail again'; end if;

  -- the same station on another state's page keeps its first state
  insert into net._http_response (id, status_code, content, timed_out) values (990009, 200, page2, false);
  insert into banjir_watch.fetch_requests values (990009, 'NSN', '2026-12-18 09:47+08');
  perform banjir_watch.ingest('2026-12-18 09:49+08');
  if (select state_code from banjir_watch.stations where jps_id = 'T1') <> 'MLK' then raise exception 'station moved state'; end if;

  -- prune: 7 days
  insert into banjir_watch.readings values ('T1', '2026-12-10 08:00+08', 20);
  perform banjir_watch.prune('2026-12-18 09:30+08');
  if exists (select 1 from banjir_watch.readings where jps_id = 'T1' and observed_at < '2026-12-11 09:30+08') then raise exception 'old readings not pruned'; end if;
end $$;
select 'ok' as result;
rollback;
