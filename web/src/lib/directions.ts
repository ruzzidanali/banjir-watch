/** Hand directions to the maps app the person already uses: no keys, no costs. Rivers are usually a drive. */
export type MapsLink = { app: "apple" | "google" | "waze"; url: string };

export function directionLinks(p: { lat: number; lon: number }, ios: boolean): MapsLink[] {
  const ll = `${p.lat},${p.lon}`;
  const google: MapsLink = { app: "google", url: `https://www.google.com/maps/dir/?api=1&destination=${ll}&travelmode=driving` };
  const apple: MapsLink = { app: "apple", url: `https://maps.apple.com/?daddr=${ll}&dirflg=d` };
  const waze: MapsLink = { app: "waze", url: `https://waze.com/ul?ll=${ll}&navigate=yes` };
  return ios ? [apple, google, waze] : [google, apple, waze];
}

/** iPhone, iPod, or an iPad (which reports itself as a Mac but has a touch screen). */
export function isIOS(ua: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
}
