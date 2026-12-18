"use client";

import { useEffect, useState } from "react";
import { fmtAgo, fmtClock, minutesAgo } from "@/lib/time";
import { t, type Lang } from "@/lib/i18n";

/** "Reading at 14:45 · 12 min ago", kept current while the page stays open. Starts from the server's clock. */
export default function Ago({ iso, lang, now }: { iso: string | null; lang: Lang; now: number }) {
  const [clock, setClock] = useState(now);
  useEffect(() => {
    const first = setTimeout(() => setClock(Date.now()), 0);
    const id = setInterval(() => setClock(Date.now()), 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  if (!iso) return <span className="text-xs text-muted">—</span>;
  return (
    <span className="text-xs text-muted">
      {t(lang, "updatedAt", { time: fmtClock(iso) })} · <span suppressHydrationWarning>{fmtAgo(lang, minutesAgo(iso, clock))}</span>
    </span>
  );
}
