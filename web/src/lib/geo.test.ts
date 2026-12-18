import { test } from "node:test";
import assert from "node:assert/strict";
import { fmtDistance, roundCoord } from "./geo.ts";

test("metres under 1 km, one decimal under 10 km, whole km beyond", () => {
  assert.equal(fmtDistance(0.42, false), "420 m");
  assert.equal(fmtDistance(3.24, false), "3.2 km");
  assert.equal(fmtDistance(27.6, false), "28 km");
});

test("approximate distances say so and are rounded", () => {
  assert.equal(fmtDistance(3.24, true), "~3 km");
  assert.equal(fmtDistance(0.4, true), "~1 km");
});

test("coordinates are rounded to about 100 m before leaving the phone", () => {
  assert.equal(roundCoord(3.157912), 3.158);
  assert.equal(roundCoord(101.71164), 101.712);
});
