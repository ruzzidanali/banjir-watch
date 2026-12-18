/** "420 m", "3.2 km", "28 km"; approximate positions: "~3 km". */
export function fmtDistance(km: number, approx: boolean): string {
  if (approx) return `~${Math.max(1, Math.round(km))} km`;
  if (km < 1) return `${Math.round(km * 100) * 10} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** About 100 m: enough to find nearby rivers, not enough to pinpoint a home. */
export const roundCoord = (v: number) => Math.round(v * 1000) / 1000;
