export type Thresholds = { normal: number | null; alert: number | null; warning: number | null; danger: number | null };
export type ThresholdKey = keyof Thresholds;
export const THRESHOLD_KEYS: ThresholdKey[] = ["normal", "alert", "warning", "danger"];

export type Gauge = { min: number; max: number; levelPct: number | null; ticks: { key: ThresholdKey; value: number; pct: number }[] };

/** Places the level and the thresholds on a 0-100 scale for a horizontal gauge. Null without thresholds. */
export function gaugeScale(th: Thresholds, level: number | null): Gauge | null {
  const ticks = THRESHOLD_KEYS.filter((k) => th[k] != null).map((k) => ({ key: k, value: Number(th[k]) }));
  if (ticks.length === 0) return null;
  const values = ticks.map((t) => t.value).concat(level == null ? [] : [Number(level)]);
  let min = Math.min(...values);
  let max = Math.max(...values);
  const span = max - min || 1;
  min -= span * 0.12;
  max += span * 0.12;
  const pct = (v: number) => Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));
  return { min, max, levelPct: level == null ? null : pct(Number(level)), ticks: ticks.map((t) => ({ ...t, pct: pct(t.value) })) };
}
