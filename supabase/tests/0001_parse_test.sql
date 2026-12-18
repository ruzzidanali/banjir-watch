-- parse_state_page on real InfoBanjir rows (18 Dec 2026): a normal row, an empty Station ID, "-" thresholds,
-- plus the page header and the stray </tr> tags JPS emits. Rolled back.
begin;
do $$
declare
  html text := $html$<table id='normaltable1'><thead><tr><th>No</th><th>Station ID</th><th>Station Name</th><th>Water Level (m)</th></tr></thead><tbody> </tr></tr>
<tr class='item'><td data-th='No'>1</td><td data-th='Station ID'>0270231WL</td><td data-th='Station Name'>Sg. Siput di Jamb. Sg. Simpang Ampat (F2)</td><td data-th='District'>Alor Gajah</td><td data-th='Main Basin (mm)'>Sungai Linggi (Melaka)</td><td data-th='Sub River Basin (mm)'>Sg. Linggi</td><td data-th='Last Update'>18/12/2026 09:00</td><td data-th='wl'> <a href='/index.php/wl-graph/?stationid=27598' id='wl' target='_blank'> 23.55</a></td><td data-th='Normal'>23.00</td><td data-th='Alert'>24.20</td><td data-th='Warning'>24.50</td><td data-th='Danger'>25.00</td></tr></tr></tr>
<tr class='item'><td data-th='No'>1</td><td data-th='Station ID'></td><td data-th='Station Name'>Jam. di Kg. Permata Guntung (F2)</td><td data-th='District'>Perak Tengah</td><td data-th='Main Basin (mm)'>Sungai Perak</td><td data-th='Sub River Basin (mm)'>Sg. Dedap (PRK)</td><td data-th='Last Update'>18/12/2026 09:15</td><td data-th='wl'> <a href='/index.php/wl-graph/?stationid=28240' id='wl' target='_blank'> 0.71</a></td><td data-th='Normal'>-</td><td data-th='Alert'>-</td><td data-th='Warning'>-</td><td data-th='Danger'>-</td></tr></tr>
<tr class='item'><td data-th='No'>3</td><td data-th='Station ID'>0231231WL</td><td data-th='Station Name'>Sg. Rasau di Tugu Keris (F2)</td><td data-th='District'>Klang</td><td data-th='Main Basin (mm)'>Sungai Klang</td><td data-th='Sub River Basin (mm)'>Sg. Rasau</td><td data-th='Last Update'>18/12/2026 08:45</td><td data-th='wl'> <a href='/index.php/wl-graph/?stationid=27384' id='wl' target='_blank'> -</a></td><td data-th='Normal'>1.86</td><td data-th='Alert'>3.00</td><td data-th='Warning'>3.30</td><td data-th='Danger'>3.70</td></tr>
<tr class='item'><td data-th='No'>3</td><td data-th='Station ID'>0670581WL</td><td data-th='Station Name'>Sg. Terengganu di Stewong Jatuh (F1)</td><td data-th='District'>Setiu</td><td data-th='Main Basin (mm)'>Sungai Terengganu</td><td data-th='Sub River Basin (mm)'>Sg. Nerus</td><td data-th='Last Update'>18/12/2026 09:00</td><td data-th='wl'> <a href='/index.php/wl-graph/?stationid=_TSET0074' id='wl' target='_blank'> 41.24</a></td><td data-th='Normal'>42.00</td><td data-th='Alert'>45.00</td><td data-th='Warning'>46.00</td><td data-th='Danger'>47.00</td></tr></tr>
</tbody></table>$html$;
  n int;
  r record;
begin
  select count(*) into n from banjir_watch.parse_state_page(html);
  if n <> 4 then raise exception 'expected 4 rows, got %', n; end if;

  select * into r from banjir_watch.parse_state_page(html) where jps_id = '27598';
  if r.station_code <> '0270231WL' or r.name <> 'Sg. Siput di Jamb. Sg. Simpang Ampat (F2)' or r.district <> 'Alor Gajah'
     or r.main_basin <> 'Sungai Linggi (Melaka)' or r.sub_basin <> 'Sg. Linggi' then raise exception 'text fields wrong: %', r; end if;
  if r.level <> 23.55 or r.normal <> 23.00 or r.alert <> 24.20 or r.warning <> 24.50 or r.danger <> 25.00 then raise exception 'numbers wrong: %', r; end if;
  if r.observed_at <> '2026-12-18 09:00+08'::timestamptz then raise exception 'time wrong: %', r.observed_at; end if;

  select * into r from banjir_watch.parse_state_page(html) where jps_id = '28240';
  if r.station_code is not null then raise exception 'empty Station ID should be null'; end if;
  if r.level <> 0.71 or r.normal is not null or r.danger is not null then raise exception '"-" thresholds should be null: %', r; end if;

  select * into r from banjir_watch.parse_state_page(html) where jps_id = '27384';
  if r.level is not null then raise exception 'a "-" level should be null'; end if;
  if r.danger <> 3.70 then raise exception 'thresholds lost on a row without level'; end if;

  select * into r from banjir_watch.parse_state_page(html) where jps_id = '_TSET0074';
  if r.level <> 41.24 or r.station_code <> '0670581WL' then raise exception 'non-numeric graph id row wrong: %', r; end if;

  select count(*) into n from banjir_watch.parse_state_page('<html>totally different page</html>');
  if n <> 0 then raise exception 'a changed page should give 0 rows, not an error'; end if;
end $$;
select 'ok' as result;
rollback;
