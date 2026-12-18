import { test } from "node:test";
import assert from "node:assert/strict";
import { gaugeScale } from "./gauge.ts";

const th = { normal: 23, alert: 24.2, warning: 24.5, danger: 25 };

test("level and thresholds land in order on a 0-100 scale", () => {
  const g = gaugeScale(th, 24.1)!;
  const pct = Object.fromEntries(g.ticks.map((t) => [t.key, t.pct]));
  assert.ok(pct.normal < g.levelPct! && g.levelPct! < pct.alert && pct.alert < pct.warning && pct.warning < pct.danger);
  assert.ok(pct.normal >= 0 && pct.danger <= 100);
});

test("a level above danger stays on the scale", () => {
  const g = gaugeScale(th, 30)!;
  assert.ok(g.levelPct! <= 100 && g.levelPct! > g.ticks.find((t) => t.key === "danger")!.pct);
});

test("missing thresholds are left out; none at all gives null", () => {
  const g = gaugeScale({ normal: null, alert: 2, warning: null, danger: 4 }, 3)!;
  assert.deepEqual(g.ticks.map((t) => t.key), ["alert", "danger"]);
  assert.equal(gaugeScale({ normal: null, alert: null, warning: null, danger: null }, 3), null);
});

test("no level: the ticks still show, level is null", () => {
  const g = gaugeScale(th, null)!;
  assert.equal(g.levelPct, null);
  assert.equal(g.ticks.length, 4);
});
