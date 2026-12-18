import { test } from "node:test";
import assert from "node:assert/strict";
import { fmtAgo, fmtClock, fmtDateTime, minutesAgo } from "./time.ts";

const now = Date.parse("2026-12-18T07:00:00Z"); // 15:00 MYT

test("minutes ago, never negative", () => {
  assert.equal(minutesAgo("2026-12-18T06:48:00Z", now), 12);
  assert.equal(minutesAgo("2026-12-18T07:05:00Z", now), 0);
});

test("ago in both languages", () => {
  assert.equal(fmtAgo("bm", 0), "baru tadi");
  assert.equal(fmtAgo("bm", 12), "12 min lalu");
  assert.equal(fmtAgo("en", 12), "12 min ago");
  assert.equal(fmtAgo("bm", 130), "2 jam lalu");
  assert.equal(fmtAgo("en", 60 * 24 * 3), "3 days ago");
});

test("clock and date are Malaysia time, whatever the server's zone", () => {
  assert.equal(fmtClock("2026-12-18T06:45:00Z"), "14:45");
  assert.equal(fmtDateTime("2026-12-18T16:05:00Z"), "19/12 00:05");
});
