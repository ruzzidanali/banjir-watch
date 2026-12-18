# Banjir Watch

**Is the river near you rising?** Live river levels from JPS stations across Malaysia, updated every 15 minutes. Free, no sign-in, BM/EN, installable.

- 📍 Nearest stations, each with its level, status (Normal / Waspada / Amaran / Bahaya), trend and reading time
- Map of ~680 stations coloured by status, with Bahaya pulsing
- Station page: level against JPS's thresholds, 24 h / 7 day chart, directions
- Every reading shows its time; old data is faded; a red bar appears if the feed stops

> Not an official warning. Follow instructions from NADMA, APM and the authorities. Data: JPS Public InfoBanjir.

## How it works

```
pg_cron (every 15 min) ──► pg_net GET 15 InfoBanjir state pages ──► net._http_response
pg_cron (2 min later)  ──► banjir_watch.ingest(): parse HTML in SQL → stations, readings, latest, fetch_log
Next.js on Vercel      ──► read-only functions (map_points, stations_near, station_detail, …) with the anon key
```

Everything runs inside Supabase (schema `banjir_watch` in the shared "Dev Data" project); there's no server to deploy apart from the website.

| Folder | What |
|---|---|
| `supabase/migrations/` | schema + parser, fetch/ingest/prune + schedule, read API, station locations |
| `supabase/tests/` | SQL tests, run inside `begin … rollback` |
| `web/` | Next.js 16 + TypeScript + Tailwind 4 + GSAP + MapLibre |

## Setup

1. **Database.** Apply `supabase/migrations/*.sql` in order to the Supabase project (already done on Dev Data). The cron jobs start by themselves.
2. **Expose the schema.** Supabase → Project Settings → Data API → *Exposed schemas* → add `banjir_watch` → Save.
3. **Vercel.** New project from this repo, **Root Directory `web`**, then environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the anon / publishable key)

   Region is `hnd1` (Tokyo, closest to the database) via `web/vercel.json`.

## Develop

```bash
cd web
cp .env.example .env.local   # fill in the two values
npm install
npm run dev
npm test                      # unit tests (node:test via tsx)
```

## Data

- Levels and thresholds: Jabatan Pengairan dan Saliran (JPS), [Public InfoBanjir](https://publicinfobanjir.water.gov.my). One request per state page every 15 minutes.
- Station coordinates: data.gov.my flood-warning dataset (Feb 2024). Stations without coordinates are placed at their district centre and marked approximate.
- Map: [OpenFreeMap](https://openfreemap.org), © OpenStreetMap contributors.
