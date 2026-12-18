import { test } from "node:test";
import assert from "node:assert/strict";
import { directionLinks, isIOS } from "./directions.ts";

test("drive directions to the station in each app; Apple first on iOS", () => {
  const p = { lat: 3.15, lon: 101.71 };
  const a = directionLinks(p, false);
  assert.deepEqual(a.map((l) => l.app), ["google", "apple", "waze"]);
  assert.match(a[0].url, /destination=3\.15,101\.71&travelmode=driving/);
  assert.match(a[1].url, /daddr=3\.15,101\.71&dirflg=d/);
  assert.match(a[2].url, /ll=3\.15,101\.71&navigate=yes/);
  assert.equal(directionLinks(p, true)[0].app, "apple");
});

test("iPad that reports as a Mac counts as iOS", () => {
  assert.equal(isIOS("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), true);
  assert.equal(isIOS("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), false);
  assert.equal(isIOS("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", 5), true);
});
