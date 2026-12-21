-- Fix: JPS marks the level cell of a river at or above a threshold as <td data-th='wl' id='alert'|'warning'|'danger'>.
-- The old pattern only matched <td data-th='wl'>, so exactly those readings were stored as "no reading".
-- Also: a few graph ids contain spaces ("SG MUAR", " 2523001_"); they were cut short or dropped.
-- Every cell now accepts extra attributes. The level pattern starts lazy ([^>]*?) on purpose: in Postgres the first
-- quantifier sets greediness for the whole pattern, and a greedy match would read past a "-" level into the next cell.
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
      nullif(trim(substring(p from $r$stationid=\s*([^'"<>]+)$r$)), '')  as gid,
      substring(p from $r$data-th='Station ID'[^>]*?>([^<]*)<$r$)              as code,
      substring(p from $r$data-th='Station Name'[^>]*?>([^<]*)<$r$)            as nm,
      substring(p from $r$data-th='District'[^>]*?>([^<]*)<$r$)                as dist,
      substring(p from $r$data-th='Main Basin[^']*'[^>]*?>([^<]*)<$r$)         as mb,
      substring(p from $r$data-th='Sub River Basin[^']*'[^>]*?>([^<]*)<$r$)    as sb,
      substring(p from $r$data-th='Last Update'[^>]*?>([^<]*)<$r$)             as upd,
      substring(p from $r$data-th='wl'[^>]*?>(.*?)</td>$r$)                    as wl,
      substring(p from $r$data-th='Normal'[^>]*?>([^<]*)<$r$)                  as n,
      substring(p from $r$data-th='Alert'[^>]*?>([^<]*)<$r$)                   as a,
      substring(p from $r$data-th='Warning'[^>]*?>([^<]*)<$r$)                 as w,
      substring(p from $r$data-th='Danger'[^>]*?>([^<]*)<$r$)                  as d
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
