import { test } from "node:test";
import assert from "node:assert/strict";
import { STATUSES, severity, statusColor, statusLabel, isRaised } from "./status.ts";

test("severity orders Bahaya > Amaran > Waspada > Normal > none/unknown", () => {
  const sorted = [...STATUSES].sort((a, b) => severity(b) - severity(a));
  assert.deepEqual(sorted.slice(0, 4), ["danger", "warning", "alert", "normal"]);
  assert.equal(severity("none"), 0);
  assert.equal(severity("unknown"), 0);
});

test("labels use the official BM words, with English", () => {
  assert.equal(statusLabel("bm", "danger"), "Bahaya");
  assert.equal(statusLabel("bm", "warning"), "Amaran");
  assert.equal(statusLabel("bm", "alert"), "Waspada");
  assert.equal(statusLabel("en", "warning"), "Warning");
  assert.equal(statusLabel("en", "none"), "No thresholds");
});

test("each status has its own colour; unknown values fall back to grey", () => {
  const colours = new Set(["danger", "warning", "alert", "normal"].map((s) => statusColor(s)));
  assert.equal(colours.size, 4);
  assert.equal(statusColor("whatever"), statusColor("unknown"));
});

test("raised means Waspada or worse", () => {
  assert.equal(isRaised("alert"), true);
  assert.equal(isRaised("danger"), true);
  assert.equal(isRaised("normal"), false);
  assert.equal(isRaised("none"), false);
});
