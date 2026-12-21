/** Anchor for a district section on a state page, e.g. "Hulu Selangor" → "d-hulu-selangor". */
export const districtAnchor = (district: string) =>
  "d-" +
  district
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * MapLibre zoom stops for a circle that covers about `km` around a district centre, so it shrinks and grows with
 * the map instead of staying a fixed size on screen. Pixels per metre double with each zoom level.
 * Returns [zoomA, radiusA, zoomB, radiusB] for an exponential(2) interpolation.
 */
export function riskRadiusStops(km: number): [number, number, number, number] {
  const metresPerPixelAtZ0 = 156543.03 * Math.cos((3.5 * Math.PI) / 180); // Malaysia ≈ 3.5°N
  const px = (z: number) => (km * 1000) / (metresPerPixelAtZ0 / 2 ** z);
  return [6, px(6), 14, px(14)];
}
