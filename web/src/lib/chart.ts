import { THRESHOLD_KEYS, type ThresholdKey, type Thresholds } from "./gauge";

export type Point = { observed_at: string; level: number | null };
export type Chart = {
  path: string;
  yMin: number;
  yMax: number;
  tStart: number;
  tEnd: number;
  lines: { key: ThresholdKey; value: number; y: number }[];
  offChart: { key: ThresholdKey; value: number }[];
  yTicks: { value: number; y: number }[];
  last: { x: number; y: number; level: number; observed_at: string } | null;
};

const GAP_MS = 45 * 60 * 1000;

/**
 * Lays out a level-over-time line in a width×height box. Thresholds close to the data are drawn as lines;
 * ones far away would flatten the river into a straight line, so they are listed as off the chart instead.
 */
export function buildChart(points: Point[], th: Thresholds, size: { width: number; height: number }): Chart | null {
  const data = points
    .filter((p) => p.level != null)
    .map((p) => ({ t: Date.parse(p.observed_at), v: Number(p.level), iso: p.observed_at }))
    .sort((a, b) => a.t - b.t);
  if (data.length === 0) return null;

  let lo = Math.min(...data.map((d) => d.v));
  let hi = Math.max(...data.map((d) => d.v));
  const reach = Math.max(0.5, 2 * (hi - lo));
  const lines: Chart["lines"] = [];
  const offChart: Chart["offChart"] = [];
  const near: { key: ThresholdKey; value: number }[] = [];
  for (const key of THRESHOLD_KEYS) {
    const v = th[key];
    if (v == null) continue;
    const value = Number(v);
    if (value <= hi + reach && value >= lo - reach) near.push({ key, value });
    else offChart.push({ key, value });
  }
  for (const n of near) {
    lo = Math.min(lo, n.value);
    hi = Math.max(hi, n.value);
  }
  const span = hi - lo || 1;
  const yMin = lo - span * 0.08;
  const yMax = hi + span * 0.08;

  // Time axis spans the request window's data; a single point sits in the middle.
  const tStart = data[0].t;
  const tEnd = data.length > 1 ? data[data.length - 1].t : tStart + 1;
  const x = (t: number) => (data.length > 1 ? ((t - tStart) / (tEnd - tStart)) * size.width : size.width / 2);
  const y = (v: number) => size.height - ((v - yMin) / (yMax - yMin)) * size.height;
  const r = (n: number) => Math.round(n * 10) / 10;

  // A missing level breaks the line too.
  const breaks = new Set<number>();
  points.forEach((p) => {
    if (p.level == null) breaks.add(Date.parse(p.observed_at));
  });
  const nullTimes = [...breaks].sort((a, b) => a - b);

  let path = "";
  data.forEach((d, i) => {
    const prev = data[i - 1];
    const broken = !prev || d.t - prev.t > GAP_MS || nullTimes.some((n) => n > prev.t && n < d.t);
    path += `${broken ? "M" : "L"}${r(x(d.t))},${r(y(d.v))}`;
  });

  for (const n of near) lines.push({ ...n, y: r(y(n.value)) });

  const yTicks: Chart["yTicks"] = [];
  for (let i = 0; i <= 4; i++) {
    const value = yMin + ((yMax - yMin) * i) / 4;
    yTicks.push({ value, y: r(y(value)) });
  }

  const l = data[data.length - 1];
  return { path, yMin, yMax, tStart, tEnd, lines, offChart, yTicks, last: { x: r(x(l.t)), y: r(y(l.v)), level: l.v, observed_at: l.iso } };
}
