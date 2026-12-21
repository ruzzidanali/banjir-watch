import { test } from "node:test";
import assert from "node:assert/strict";
import { districtAnchor, riskRadiusStops } from "./risk.ts";

test("district anchors are stable, lower-case and URL-safe", () => {
  assert.equal(districtAnchor("Hulu Selangor"), "d-hulu-selangor");
  assert.equal(districtAnchor("Kota Bharu"), "d-kota-bharu");
  assert.equal(districtAnchor("  Batu Pahat "), "d-batu-pahat");
  assert.equal(districtAnchor("Kuala Lumpur (WP)"), "d-kuala-lumpur-wp");
  assert.equal(districtAnchor("—"), "d-");
});

test("the risk circle keeps a real-world radius: doubling per zoom level", () => {
  const stops = riskRadiusStops(10);
  const [z1, r1, z2, r2] = stops;
  assert.equal(z2 - z1, 8);
  assert.ok(Math.abs(r2 / r1 - 2 ** 8) < 1e-9);
  // ~10 km at Malaysia's latitude is ~4 px at zoom 6
  assert.ok(Math.abs(r1 - 4.1) < 0.2);
});
