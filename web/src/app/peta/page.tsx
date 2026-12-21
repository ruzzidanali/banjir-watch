import type { Metadata } from "next";
import MapView from "@/components/MapView";
import { getLang } from "@/lib/cookies";
import { districtRisk, mapPoints, summary } from "@/lib/db";
import { nowMs } from "@/lib/time";

export const metadata: Metadata = { title: "Peta" };

export default async function MapPage() {
  const lang = await getLang();
  const [points, states, risk] = await Promise.all([mapPoints(), summary(), districtRisk()]);
  const sorted = [...states].sort((a, b) => a.name_ms.localeCompare(b.name_ms));
  return (
    // Full-bleed: out of the page column, between the header and the phone tab bar.
    <div className="map-frame relative left-1/2 -mt-6 w-screen -translate-x-1/2">
      <MapView points={points} states={sorted} risk={risk} lang={lang} now={nowMs()} />
    </div>
  );
}
