// Server-side data access. Every call goes through the read-only functions in schema banjir_watch.
import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import type { Thresholds } from "./gauge";

type Live = {
  level: number | null;
  status: string;
  trend: string;
  observed_at: string | null;
  stale: boolean;
  approx: boolean;
};
export type MapPoint = Live & { jps_id: string; name: string; district: string; state_code: string; lat: number; lon: number };
export type NearStation = MapPoint & Thresholds & { distance_km: number; change_1h: number | null };
export type StateStation = Live & Thresholds & { jps_id: string; name: string; district: string; main_basin: string | null; change_1h: number | null };
export type StationDetail = MapPoint &
  Thresholds & {
    station_code: string | null;
    state_name_ms: string;
    state_name_en: string;
    main_basin: string | null;
    sub_basin: string | null;
    change_1h: number | null;
  };
export type HistoryPoint = { observed_at: string; level: number | null };
export type StateSummary = {
  state_code: string;
  name_ms: string;
  name_en: string;
  total: number;
  danger: number;
  warning: number;
  alert: number;
  normal: number;
  no_threshold: number;
  unknown: number;
  stale: number;
  rising: number;
};
export type RiskRiver = { id: string; name: string; status: string; level: number | null; trend: string };
export type DistrictRisk = {
  state_code: string;
  state_name_ms: string;
  state_name_en: string;
  district: string;
  lat: number;
  lon: number;
  worst: string;
  raised: number;
  rising: number;
  total: number;
  rivers: RiskRiver[];
};
export type Health = { last_ok_at: string | null; newest_reading: string | null; states_ok: number; healthy: boolean };

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY are not set");
  return createClient(url, key, { db: { schema: "banjir_watch" }, auth: { persistSession: false } });
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T[]> {
  const { data, error } = await client().rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return (data ?? []) as T[];
}

// Readings change every 15 minutes; a minute of caching keeps the database calm without hiding news.
const MINUTE = 60;
const cached = <A extends unknown[], R>(fn: (...a: A) => Promise<R>, key: string) =>
  unstable_cache(fn, ["bw", key], { revalidate: MINUTE });

export const mapPoints = cached(() => rpc<MapPoint>("map_points"), "map");
export const summary = cached(() => rpc<StateSummary>("summary"), "summary");
export const health = cached(async (): Promise<Health> => {
  const [h] = await rpc<Health>("health");
  return h ?? { last_ok_at: null, newest_reading: null, states_ok: 0, healthy: false };
}, "health");
export const districtRisk = cached(() => rpc<DistrictRisk>("district_risk"), "risk");
export const stationsIn = cached((state: string) => rpc<StateStation>("stations_in", { p_state: state }), "state");
export const stationDetail = cached(async (id: string) => (await rpc<StationDetail>("station_detail", { p_id: id }))[0] ?? null, "station");
export const stationHistory = cached((id: string, hours: number) => rpc<HistoryPoint>("station_history", { p_id: id, p_hours: hours }), "history");
// Coordinates arrive rounded to ~100 m, so many visitors share a cache entry.
export const stationsNear = cached(
  (lat: number, lon: number) => rpc<NearStation>("stations_near", { p_lat: lat, p_lon: lon, p_n: 6 }),
  "near",
);
