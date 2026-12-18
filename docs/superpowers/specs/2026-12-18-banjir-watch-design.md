# Banjir Watch — Design (v1)

Date: 2026-12-18 · Owner: Ruzzidan (ruzzidanali) · Status: draft for approval

## 1. Intent

A free public web app that answers **"Is the river near me rising, and how close is it to danger?"** for anyone in Malaysia, using the Department of Irrigation and Drainage's (JPS) live river water levels. It is a portfolio project in the same family as KL Transit Map and Harga Barang: useful to ordinary people, no sign-in, BM/EN, installable.

**v1 = live river levels only. Push alerts are v2** (the user's call).

Success: on a rainy night, a person opens the site, taps 📍, and within 5 seconds sees the nearest river stations, each with its level, its status (Normal / Waspada / Amaran / Bahaya), whether it's rising, and how fresh the reading is.

## 2. Goals, non-goals, anti-goals

**Goals (v1)**
- Nearest river stations to me (📍), each shown as a status card.
- A map of every station, coloured by status, with DANGER pulsing. Filter by state.
- A Malaysia-wide summary at the top: "N stations at Bahaya · N at Amaran · N at Waspada".
- Station page: the current level against the four thresholds, a 24-hour chart with the threshold lines, the trend (rising / falling / steady, with the change in the last hour), the last update time, and Directions (Google Maps / Apple Maps / Waze, reusing KL Transit's approach).
- State and district lists, for browsing without location.
- BM default, EN toggle, installable PWA, a "Tentang data" page.

**Non-goals (v1)**
- Push notifications or follow-a-station (v2).
- Rainfall (the stations' rain readings) beyond what the water-level page gives. v1 is water level only.
- Flood forecasting or predictions of any kind.
- Evacuation centres (PPS) and the JKM data. Maybe later.

**Anti-goals (would be a failure even if it works)**
- **Showing an old reading as current.** Every number shows its time. A station not updated for over 2 hours is greyed "data lama". If our fetch job hasn't succeeded for over 45 minutes, a red banner says so on every page.
- Looking like an official warning service. Every page carries: "Not an official warning. Follow instructions from NADMA, APM and the authorities. Data: JPS Public InfoBanjir."
- Hammering JPS's site. Exactly one request per state page every 15 minutes.

## 3. Data — findings that shape the design (checked live on 2026-12-18)

- **data.gov.my `/flood-warning` is frozen.** It returns 1,276 stations, but the newest reading is 2024-02-23. It is not used for levels.
- **JPS Public InfoBanjir state pages are live.** `https://publicinfobanjir.water.gov.my/aras-air/data-paras-air/aras-air-data/?state=<CODE>&district=ALL&station=ALL&lang=en` returns an HTML table. Each row `<tr class='item'>` has cells marked `data-th='Station ID' | 'Station Name' | 'District' | 'Main Basin (mm)' | 'Sub River Basin (mm)' | 'Last Update' (dd/mm/yyyy HH:MM, MYT) | 'wl' (level, inside a link) | 'Normal' | 'Alert' | 'Warning' | 'Danger'`.
- **State codes that work** (with station counts on 18 Dec): PLS 6, KDH 49, PNG 23, PRK 27, SEL 124, WLH 45, NSN 19, MLK 25, JHR 98, PHG 64, TRG 45, KEL 37, SRK 107, SAB 3, WLP 5. That's about 677 stations. PTJ returns 0 and is dropped.
- **Gaps:** some cells hold "-" or "N/A" instead of a number. These are stored as null and shown as "tiada bacaan" (no reading).
- **Not provided:** coordinates and trend. Trend is computed from our own history. Coordinates come from §5.

## 4. Approach (chosen: B, all inside Supabase)

| | Approach | Verdict |
|---|---|---|
| A | .NET worker on GitHub Actions every 15 min | GitHub's schedule often runs 5–20 min late; bad for a rising river |
| **B (chosen)** | **`pg_cron` + `pg_net` inside the Dev Data database** | On time and free, with nothing to deploy. `pg_net` was enabled and tested: 200 OK from all 15 state pages |
| C | Next.js route + outside pinger | Vercel Hobby cron runs only once a day; adds a third-party service |

**How B runs** (all in schema `banjir_watch`):
1. **`pg_cron` at minutes 2, 17, 32 and 47.** It calls `banjir_watch.request_all()`, which runs one `net.http_get` per state code and records each request id in `fetch_requests` (`request_id`, `state_code`, `requested_at`).
2. **`pg_cron` at minutes 4, 19, 34 and 49.** It calls `banjir_watch.ingest()`, which:
   - reads the finished responses from `net._http_response` for the pending requests;
   - parses the rows with SQL regex in a function `parse_state_page(html text) → setof row`;
   - upserts `stations`;
   - inserts into `readings` (only when `(station_id, observed_at)` is new);
   - updates `latest`;
   - records the outcome in `fetch_log` (state, http status, rows parsed, error);
   - clears the processed requests.

   A state whose page fails keeps its last good data, and its failure is logged.
3. **Daily at 03:10 MYT:** delete readings older than 14 days, and `fetch_log` older than 7 days.

**Size:** about 677 stations × 96 readings a day × 14 days ≈ 0.9 M rows. At about 40 bytes plus index each, that's roughly 60–80 MB. It's too close to the shared 500 MB once other projects grow, so **retention is 7 days** (about 35 MB). The 24-hour chart only needs 1 day; 7 days allows a "past week" tab later.

## 5. Station locations (chosen: mix)

- **Exact pins:** a one-off seed, run at build time from the frozen data.gov.my list (which has `latitude`, `longitude`, `station_name`, `station_id`, `station_code`). It matches InfoBanjir stations by, in order:
  1. Station ID with the "WL" suffix removed, equal to the API `station_id` without its "_" suffix;
  2. normalised name (lower case, letters and digits only, the "(F2)"-style suffix dropped), with the same district.

  This is checked on the Selangor page so far: about 50% match.
- **Approximate pins for the rest:** the centre of the station's district, from a bundled table of district centres (the same kind of table as Harga Barang), with a small spread so pins don't stack. These are marked `geo_quality = 'district'` and shown with a dashed outline and "lokasi anggaran" (approximate location).
- `stations.lat/lon/geo_quality` can be corrected by hand later in a small `station_overrides` table that the seed applies last.
- "Near me" ranks by distance as usual. An approximate station shows "~ dalam daerah X" (somewhere in district X) instead of a precise distance.

## 6. Schema `banjir_watch`

- `stations(station_id text pk, name, district, state_code, state_name, main_basin, sub_basin, normal, alert, warning, danger numeric(8,3), lat, lon double, geo_quality text check in ('exact','district'), first_seen, last_seen timestamptz)`
- `readings(station_id, observed_at timestamptz, level numeric(8,3) null, pk(station_id, observed_at))`
- `latest(station_id pk, observed_at, level, status text, trend text check in ('rising','falling','steady','unknown'), change_1h numeric, updated_at)`. Updated by `ingest`. Status is worked out from the level and thresholds (Bahaya ≥ danger > Amaran ≥ warning > Waspada ≥ alert > Normal; "unknown" when the level is null; JPS's own thresholds as published). Trend compares the newest level with the newest one about 60 minutes earlier (±0.02 m counts as steady).
- `fetch_requests`, `fetch_log` (private).
- View `status_summary` (counts by status, overall and per state), view `health` (the last successful ingest time, and states failing in the last hour).
- **Read functions for the site:**
  - `stations_near(lat, lon, n)`
  - `stations_in(state_code, district?)`
  - `station_detail(id)`
  - `station_history(id, hours)`
  - `map_points()` (id, lat, lon, status, geo_quality, level, observed_at)
  - `summary()`

  `anon` can only read through these, with RLS and grants as in Harga Barang. Fetch, ingest and parse functions are not callable by anon.

## 7. Website

Next.js (App Router) + TypeScript + Tailwind + GSAP on Vercel (region hnd1), reading Supabase with the publishable key, as Harga Barang does. The pages are dynamic and fetch fresh data (data changes every 15 min), with a 60 s cache on shared reads.

- **Home `/`:**
  - the health banner, if any;
  - a summary strip with Bahaya, Amaran and Waspada counts (each links to a filtered list);
  - 📍 "Stesen berdekatan" (nearest stations): the 5 nearest as cards. Each card shows name, river, district, a status chip, the level against the danger level as a horizontal gauge with the four thresholds ticked, a trend arrow with the 1 h change, and "dikemas kini 08:45 (12 min lalu)" (updated 08:45, 12 minutes ago);
  - "Lihat peta" (see map) and a state picker.
- **Map `/peta`:** MapLibre GL with free OpenStreetMap-based tiles (no key; e.g. the OpenFreeMap style URL), with OSM attribution. Dots coloured by status, DANGER pulsing (GSAP or CSS, respecting reduced motion), approximate pins dashed. Tapping a dot opens a bottom sheet card linking to the station page.
- **Station `/stesen/[id]`:** a large status block, the gauge, a 24 h chart (SVG, threshold lines labelled), trend, last update, river basin, district, Directions, "lokasi anggaran" when relevant, and "Lihat di InfoBanjir" (a link to JPS's own graph page).
- **State `/negeri/[code]`:** stations grouped by district, most severe first.
- **Tentang `/tentang`:**
  - where the data comes from and how often;
  - why some locations are approximate;
  - the official-warning disclaimer and who to contact (999, APM / NADMA portals);
  - privacy (location stays on the phone);
  - credit to JPS.
- **Colours:** Normal green, Waspada yellow, Amaran orange, Bahaya red. Each status also has an icon and its word, so colour is never the only signal.

## 8. Repository and delivery

A new repo, `banjir-watch`, with:
- `web/` (Next.js);
- `supabase/migrations/` (schema, parse/ingest functions, cron jobs, seed);
- `supabase/tests/` (SQL tests run in BEGIN…ROLLBACK, using saved sample HTML of a real state page);
- `docs/`;
- `.github/workflows/ci.yml` (web typecheck, lint, test, build).

Delivered as a zip. Migrations are applied to Dev Data by Claude with the user's yes; the cron jobs start on their own after that.

## 9. Left to the builder

The exact regexes (tested on the saved real page), the chart and map component details, the district-centre table, the GSAP motion, the copy wording, and the indexes.

## 10. Risks

- **JPS changes the page HTML:** parsing returns 0 rows, which `fetch_log` records. The health banner appears after 45 min, and the site keeps the last good data with its timestamps. The fix is a parser update.
- **JPS blocks or slows our requests:** the same handling. One request per state every 15 min is far below normal browsing.
- **Approximate pins misread as exact:** dashed style, the "lokasi anggaran" label, and a "~" distance.
