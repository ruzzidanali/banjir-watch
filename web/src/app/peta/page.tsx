import type { Metadata } from "next";
import MapView from "@/components/MapView";
import { getLang } from "@/lib/cookies";
import { mapPoints, summary } from "@/lib/db";
import { nowMs } from "@/lib/time";

export const metadata: Metadata = { title: "Peta" };

export default async function MapPage() {
  const lang = await getLang();
  const [points, states] = await Promise.all([mapPoints(), summary()]);
  const sorted = [...states].sort((a, b) => a.name_ms.localeCompare(b.name_ms));
  return (
    // Full-bleed: out of the page column, between the header and the phone tab bar.
    <div className="relative left-1/2 -mt-6 h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] w-screen -translate-x-1/2 md:h-[calc(100dvh-3.5rem)]">
      <MapView points={points} states={sorted} lang={lang} now={nowMs()} />
    </div>
  );
}
