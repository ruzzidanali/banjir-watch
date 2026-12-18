import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChart } from "./chart.ts";

const t0 = Date.parse("2026-12-18T00:00:00Z");
const pts = (levels: (number | null)[], stepMin = 15) =>
  levels.map((level, i) => ({ observed_at: new Date(t0 + i * stepMin * 60000).toISOString(), level }));
const size = { width: 600, height: 240 };

test("a line from left to right; higher level is higher on screen", () => {
  const c = buildChart(pts([1, 2, 3]), { normal: null, alert: null, warning: null, danger: null }, size)!;
  assert.match(c.path, /^M/);
  const ys = [...c.path.matchAll(/[ML]([\d.]+),([\d.]+)/g)].map((m) => Number(m[2]));
  assert.ok(ys[0] > ys[1] && ys[1] > ys[2]);
  assert.equal(c.last!.level, 3);
});

test("a gap over 45 minutes or a missing level breaks the line", () => {
  const c = buildChart(pts([1, null, 2, 2.1]), { normal: null, alert: null, warning: null, danger: null }, size)!;
  assert.equal((c.path.match(/M/g) ?? []).length, 2);
  const g = buildChart(pts([1, 1.1], 60), { normal: null, alert: null, warning: null, danger: null }, size)!;
  assert.equal((g.path.match(/M/g) ?? []).length, 2);
});

test("nearby thresholds are drawn; far ones are listed as off the chart", () => {
  const c = buildChart(pts([24.0, 24.1, 24.15]), { normal: 23.9, alert: 24.2, warning: 24.5, danger: 40 }, size)!;
  assert.deepEqual(c.lines.map((l) => l.key), ["normal", "alert", "warning"]);
  assert.deepEqual(c.offChart.map((l) => l.key), ["danger"]);
  for (const l of c.lines) assert.ok(l.y >= 0 && l.y <= size.height);
});

test("no readings at all gives null", () => {
  assert.equal(buildChart([], { normal: 1, alert: 2, warning: 3, danger: 4 }, size), null);
  assert.equal(buildChart(pts([null, null]), { normal: 1, alert: 2, warning: 3, danger: 4 }, size), null);
});

test("a flat line still gets a usable range", () => {
  const c = buildChart(pts([5, 5, 5]), { normal: null, alert: null, warning: null, danger: null }, size)!;
  assert.ok(c.yMax > c.yMin);
});
