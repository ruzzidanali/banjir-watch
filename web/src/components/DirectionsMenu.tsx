"use client";

import { useSyncExternalStore } from "react";
import { directionLinks, isIOS } from "@/lib/directions";
import { t, type Lang } from "@/lib/i18n";

const noop = () => () => {};
const iosSnapshot = () => isIOS(navigator.userAgent, navigator.maxTouchPoints ?? 0);

/** Directions → the person's own maps app. */
export default function DirectionsMenu({ lat, lon, lang }: { lat: number; lon: number; lang: Lang }) {
  const ios = useSyncExternalStore(noop, iosSnapshot, () => false);
  const links = directionLinks({ lat, lon }, ios);
  return (
    <details className="group relative inline-block">
      <summary className="cursor-pointer list-none rounded-full border border-rule bg-deep px-4 py-2 text-sm font-medium hover:border-water/50 [&::-webkit-details-marker]:hidden">
        🧭 {t(lang, "directions")} <span aria-hidden className="inline-block transition-transform group-open:rotate-180">▾</span>
      </summary>
      <ul className="absolute left-0 z-30 mt-1 min-w-48 overflow-hidden rounded-xl border border-rule bg-deep-2 text-sm shadow-lg">
        {links.map((l) => (
          <li key={l.app}>
            <a href={l.url} target="_blank" rel="noreferrer" className="block px-4 py-2.5 hover:bg-white/5">
              {t(lang, `dir_${l.app}`)}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
