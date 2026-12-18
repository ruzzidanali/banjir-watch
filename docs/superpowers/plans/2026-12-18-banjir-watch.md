# Banjir Watch v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A public web app showing live JPS river levels near you, by state, and on a map, refreshed every 15 minutes inside Supabase.
**Architecture:** `pg_cron` + `pg_net` fetch the 15 InfoBanjir state pages. SQL functions parse, store and summarise them in schema `banjir_watch`. Next.js on Vercel reads them through read-only SQL functions.
**Tech:** PostgreSQL 17 (Supabase, pg_cron, pg_net), Next.js 16, React 19, TypeScript, Tailwind 4, GSAP, MapLibre GL, supabase-js, tsx + node:test.
**Spec:** `docs/superpowers/specs/2026-12-18-banjir-watch-design.md`

## Global Constraints
- Supabase project Dev Data `iqtsocwzwllzvevupyva`, schema `banjir_watch` only.
- Station key = JPS graph id (`stationid=` in the row's link), an int. The printed Station ID is optional (85 of 677 are empty).
- State codes: PLS KDH PNG PRK SEL WLH NSN MLK JHR PHG TRG KEL SRK SAB WLP.
- "Last Update" is `dd/mm/yyyy HH:MM` in Asia/Kuala_Lumpur.
- "-" or a missing number becomes null. Status rules: Bahaya ≥ danger > Amaran ≥ warning > Waspada ≥ alert > Normal. With no thresholds → `none`; with no level → `unknown`.
- Trend: newest level vs the newest reading ≤ now−55 min and ≥ now−120 min. |Δ| ≤ 0.02 m = steady; no older reading = unknown.
- Stale: a station not updated for > 2 h is `stale`. Health banner when the last successful ingest is > 45 min old.
- Retention: readings 7 days, fetch_log 7 days.
- Fetch at minutes 2/17/32/47; ingest at 4/19/34/49; prune daily at 03:10 MYT (19:10 UTC).
- Every page shows the disclaimer and the JPS credit.

## Review Focus
1. A row with empty Station ID or "-" thresholds: parsed, stored, status `none`, no crash (Task 1 test).
2. A state page that fails (non-200 or 0 rows): that state's last data stays, and fetch_log records the error (Task 2 test).
3. The same reading arriving twice (JPS didn't update): no duplicate history row, trend unchanged (Task 2 test).
4. Ingest running before responses have arrived: the requests stay pending for the next run and are not lost (Task 2 test).
5. A station JPS drops from its page: it stays, greyed as stale, and is never deleted (Task 3 read API).

### Task 1: Schema + page parser
`supabase/migrations/0001_schema.sql`, `supabase/tests/0001_parse_test.sql`
Tables: `stations`, `readings`, `latest`, `fetch_requests`, `fetch_log`, `district_centres(state_code, district, lat, lon)`, `station_coords(jps_id, lat, lon)` (exact seed). Function `banjir_watch.parse_state_page(html text) returns table(jps_id int, station_code text, name text, district text, main_basin text, sub_basin text, observed_at timestamptz, level numeric, normal numeric, alert numeric, warning numeric, danger numeric)`, splitting on `<tr class='item'>`. Grants and RLS as in Harga Barang; nothing readable by anon yet.
- Test (a real 3-row fixture plus the header and stray `</tr>`): 3 rows, values exact, empty id → `station_code` null, "-" thresholds → null, observed_at = 2026-12-18 09:15+08.

### Task 2: Fetch + ingest + cron
`0002_ingest.sql`, `tests/0002_ingest_test.sql`
`request_all()`, `ingest(p_now timestamptz default now())` (which reads `net._http_response` joined to `fetch_requests`), `status_of(level, alert, warning, danger, normal)`, `refresh_latest(p_now)`, `prune(p_now)`. Cron jobs created with `cron.schedule`.
- Tests (insert fake rows into `net._http_response` + `fetch_requests`): rows go into stations, readings and latest; a repeat ingest of the same reading adds no history; a level rising 0.10 m in 60 min → `rising` with change_1h 0.10; a failed state is logged and its old data kept; a request with no response yet stays pending; status boundaries are exact.

### Task 3: Locations + read API
`0003_read_api.sql` (+ data in `0004_seed_locations.sql`, generated after the first real ingest), `tests/0003_read_api_test.sql`
`map_points()`, `stations_near(lat, lon, n)` (haversine, district-centre stations ranked by their centre and flagged), `stations_in(state_code)`, `station_detail(jps_id)`, `station_history(jps_id, hours)`, `summary()`, `health()`. Coordinates = `station_coords` if present, else district centre + a deterministic jitter (±0.01°) by jps_id, else state centre.
- Tests: ordering by distance; approximate flag; stale after 2 h; summary counts; anon can execute the read functions and nothing else.

### Task 4: Web foundation + Home + State pages
`web/` (as Harga Barang: package.json, tsconfig, eslint, tailwind theme, i18n BM/EN, cookies for lang). Libs with node:test tests: `status.ts` (labels, colours, order), `gauge.ts` (position % of level between normal and danger + tick positions), `time.ts` (minutes ago, KL clock), `geo.ts` (`fmtDistance`), `directions.ts` (copied from KL Transit, with its tests).
Pages `/`, `/negeri/[code]`, `/tentang`. Components: HealthBanner, SummaryStrip, NearMe (client: locate → `stations_near`), StationCard, Gauge, Disclaimer.

### Task 5: Station page + chart + map
`/stesen/[id]` with an SVG chart (threshold lines) — lib `chart.ts` with tests; `/peta` MapLibre (client, dynamic import, OpenFreeMap style `https://tiles.openfreemap.org/styles/liberty`), circles coloured by status, a dashed ring for approximate, a pulsing layer for DANGER, a bottom sheet.

### Task 6: PWA, README, CI, zip
manifest + sw (network-first pages), icons, README setup (expose schema `banjir_watch`, Vercel env), ci.yml.
