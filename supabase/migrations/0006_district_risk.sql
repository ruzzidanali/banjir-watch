-- Kawasan berisiko: districts with at least one river at Waspada or worse right now (readings under 2 h old),
-- worst first. Positioned at the district centre, else the average of its stations. It says where rivers are high,
-- not where homes are flooded; the app words it that way.
create or replace function banjir_watch.district_risk()
returns table (state_code text, state_name_ms text, state_name_en text, district text, lat float8, lon float8,
               worst text, raised int, rising int, total int, rivers jsonb)
language sql stable security definer
set search_path = banjir_watch, pg_catalog
as $$
  with st as (
    select s.jps_id, s.name, s.state_code, coalesce(nullif(trim(s.district), ''), '—') district, l.base_lat, l.base_lon,
           t.level, t.trend,
           case when t.observed_at >= now() - interval '2 hours' then t.status else 'stale' end status
    from stations s
    join _located() l on l.jps_id = s.jps_id
    left join latest t on t.jps_id = s.jps_id
  ), d as (
    select st.state_code, st.district,
           max(_severity(st.status)) sev,
           count(*) filter (where _severity(st.status) >= 2)::int raised,
           count(*) filter (where _severity(st.status) >= 2 and st.trend = 'rising')::int rising,
           count(*)::int total,
           avg(st.base_lat) alat, avg(st.base_lon) alon,
           jsonb_agg(jsonb_build_object('id', st.jps_id, 'name', st.name, 'status', st.status, 'level', st.level, 'trend', st.trend)
                     order by _severity(st.status) desc, st.level desc nulls last)
             filter (where _severity(st.status) >= 2) rivers
    from st
    group by st.state_code, st.district
  )
  select d.state_code, s.name_ms, s.name_en, d.district,
         coalesce(dc.lat, d.alat), coalesce(dc.lon, d.alon),
         case d.sev when 4 then 'danger' when 3 then 'warning' else 'alert' end,
         d.raised, d.rising, d.total, d.rivers
  from d
  join states s on s.state_code = d.state_code
  left join district_centres dc on dc.state_code = d.state_code and lower(dc.district) = lower(d.district)
  where d.raised > 0
  order by d.sev desc, d.raised desc, d.district;
$$;

revoke all on function banjir_watch.district_risk() from public;
grant execute on function banjir_watch.district_risk() to anon, authenticated;
