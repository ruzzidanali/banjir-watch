-- Fetch (pg_net) → ingest (parse, store, status, trend) → prune, scheduled with pg_cron.

create extension if not exists pg_net;
create extension if not exists pg_cron;

create or replace function banjir_watch.state_url(code text)
returns text
language sql immutable
set search_path = pg_catalog
as $$
  select 'https://publicinfobanjir.water.gov.my/aras-air/data-paras-air/aras-air-data/?state=' || code || '&district=ALL&station=ALL&lang=en';
$$;

/** Level vs JPS's own thresholds. "none" when the station publishes no thresholds; "unknown" when there's no level. */
create or replace function banjir_watch.status_of(level numeric, alert numeric, warning numeric, danger numeric)
returns text
language sql immutable
set search_path = pg_catalog
as $$
  select case
    when alert is null and warning is null and danger is null then 'none'
    when level is null then 'unknown'
    when danger  is not null and level >= danger  then 'danger'
    when warning is not null and level >= warning then 'warning'
    when alert   is not null and level >= alert   then 'alert'
    else 'normal'
  end;
$$;

/** One request per state page. Called by cron at :02/:17/:32/:47. */
create or replace function banjir_watch.request_all()
returns int
language plpgsql
set search_path = banjir_watch, pg_catalog
as $$
declare
  s record;
  n int := 0;
begin
  for s in select state_code from states order by state_code loop
    insert into fetch_requests (request_id, state_code)
    values (
      net.http_get(
        url := state_url(s.state_code),
        headers := jsonb_build_object('User-Agent', 'BanjirWatch/1.0 (public flood info; +https://github.com/ruzzidanali/banjir-watch)'),
        timeout_milliseconds := 30000
      ),
      s.state_code
    );
    n := n + 1;
  end loop;
  return n;
end;
$$;

/** Rebuild `latest` for every station: newest reading, status, and trend vs about an hour before it. */
create or replace function banjir_watch.refresh_latest(p_now timestamptz default now())
returns void
language sql
set search_path = banjir_watch, pg_catalog
as $$
  insert into latest (jps_id, observed_at, level, status, trend, change_1h, updated_at)
  select s.jps_id, cur.observed_at, cur.level,
         status_of(cur.level, s.alert, s.warning, s.danger),
         case
           when cur.level is null or prev.level is null then 'unknown'
           when cur.level - prev.level >  0.02 then 'rising'
           when cur.level - prev.level < -0.02 then 'falling'
           else 'steady'
         end,
         case when cur.level is not null and prev.level is not null then cur.level - prev.level end,
         p_now
  from stations s
  left join lateral (
    select r.observed_at, r.level from readings r where r.jps_id = s.jps_id order by r.observed_at desc limit 1
  ) cur on true
  left join lateral (
    select r.level from readings r
    where r.jps_id = s.jps_id and r.level is not null
      and r.observed_at <= cur.observed_at - interval '55 minutes'
      and r.observed_at >= cur.observed_at - interval '120 minutes'
    order by r.observed_at desc limit 1
  ) prev on true
  on conflict (jps_id) do update set
    observed_at = excluded.observed_at, level = excluded.level, status = excluded.status,
    trend = excluded.trend, change_1h = excluded.change_1h, updated_at = excluded.updated_at;
$$;

/**
 * Process every finished request: parse the page, upsert stations, add new readings (never duplicates),
 * log the outcome. Requests still waiting stay for the next run; after 10 minutes they're given up.
 * A failed or changed page never removes data: the state just keeps its last good readings.
 */
create or replace function banjir_watch.ingest(p_now timestamptz default now())
returns int
language plpgsql
set search_path = banjir_watch, pg_catalog
as $$
declare
  q record;
  n int;
  total int := 0;
begin
  for q in
    select f.request_id, f.state_code, f.requested_at, r.status_code, r.content, r.timed_out, r.error_msg, (r.id is not null) as answered
    from fetch_requests f
    left join net._http_response r on r.id = f.request_id
  loop
    if not q.answered then
      if q.requested_at < p_now - interval '10 minutes' then
        insert into fetch_log (at, state_code, error) values (p_now, q.state_code, 'no response after 10 minutes');
        delete from fetch_requests where request_id = q.request_id;
      end if;
      continue;
    end if;

    if q.timed_out or q.status_code is distinct from 200 then
      insert into fetch_log (at, state_code, http_status, rows_parsed, error)
      values (p_now, q.state_code, q.status_code, 0, coalesce(q.error_msg, case when q.timed_out then 'timed out' else 'HTTP ' || coalesce(q.status_code::text, '?') end));
      delete from fetch_requests where request_id = q.request_id;
      continue;
    end if;

    -- Each state in its own block: one malformed page is logged and skipped, the other states still load.
    begin
      create temporary table if not exists _page on commit drop as select * from parse_state_page('') limit 0;
      truncate _page;
      insert into _page select * from parse_state_page(q.content);
      get diagnostics n = row_count;

      if n = 0 then
        insert into fetch_log (at, state_code, http_status, rows_parsed, error)
        values (p_now, q.state_code, q.status_code, 0, '0 rows parsed (page changed?)');
      else
        -- A station keeps the state it was first seen in, so counts don't hop between states.
        insert into stations (jps_id, station_code, name, district, state_code, main_basin, sub_basin, normal, alert, warning, danger, first_seen, last_seen)
        select distinct on (p.jps_id) p.jps_id, p.station_code, p.name, p.district, q.state_code, p.main_basin, p.sub_basin,
               p.normal, p.alert, p.warning, p.danger, p_now, p_now
        from _page p
        order by p.jps_id
        on conflict (jps_id) do update set
          station_code = coalesce(excluded.station_code, stations.station_code),
          name = excluded.name, district = excluded.district,
          main_basin = excluded.main_basin, sub_basin = excluded.sub_basin,
          normal = excluded.normal, alert = excluded.alert, warning = excluded.warning, danger = excluded.danger,
          last_seen = excluded.last_seen
        where stations.state_code = excluded.state_code;

        insert into readings (jps_id, observed_at, level)
        select distinct on (p.jps_id) p.jps_id, p.observed_at, p.level
        from _page p
        join stations s on s.jps_id = p.jps_id and s.state_code = q.state_code
        where p.observed_at is not null
        order by p.jps_id
        on conflict (jps_id, observed_at) do nothing;

        insert into fetch_log (at, state_code, http_status, rows_parsed) values (p_now, q.state_code, q.status_code, n);
        total := total + n;
      end if;
    exception when others then
      insert into fetch_log (at, state_code, http_status, rows_parsed, error)
      values (p_now, q.state_code, q.status_code, 0, left('ingest failed: ' || sqlerrm, 300));
    end;
    delete from fetch_requests where request_id = q.request_id;
  end loop;

  perform refresh_latest(p_now);
  return total;
end;
$$;

/** Keep 7 days of readings and of the fetch log. */
create or replace function banjir_watch.prune(p_now timestamptz default now())
returns void
language sql
set search_path = banjir_watch, pg_catalog
as $$
  delete from readings where observed_at < p_now - interval '7 days';
  delete from fetch_log where at < p_now - interval '7 days';
$$;

revoke all on function banjir_watch.state_url(text), banjir_watch.status_of(numeric, numeric, numeric, numeric),
  banjir_watch.request_all(), banjir_watch.refresh_latest(timestamptz), banjir_watch.ingest(timestamptz),
  banjir_watch.prune(timestamptz)
from public, anon, authenticated;

-- Schedules (UTC). Fetch :02/:17/:32/:47, ingest two minutes later, prune daily 03:10 MYT.
select cron.schedule('banjir-watch-fetch',  '2,17,32,47 * * * *', $$select banjir_watch.request_all()$$);
select cron.schedule('banjir-watch-ingest', '4,19,34,49 * * * *', $$select banjir_watch.ingest()$$);
select cron.schedule('banjir-watch-prune',  '10 19 * * *',        $$select banjir_watch.prune()$$);
