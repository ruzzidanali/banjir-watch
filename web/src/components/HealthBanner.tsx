import type { Health } from "@/lib/db";
import { t, type Lang } from "@/lib/i18n";
import { fmtDateTime } from "@/lib/time";

/** A red bar on every page when our fetch hasn't succeeded for 45 minutes, so nobody mistakes old data for live. */
export default function HealthBanner({ lang, health }: { lang: Lang; health: Health | null }) {
  if (health?.healthy) return null;
  const msg = health?.last_ok_at ? t(lang, "healthDown", { time: fmtDateTime(health.last_ok_at) }) : t(lang, "healthNever");
  return (
    <div role="alert" className="border-b border-bahaya/40 bg-bahaya/15 px-4 py-2 text-center text-sm font-medium text-ink">
      <span aria-hidden className="mr-1.5 text-bahaya">▲</span>
      {msg}
    </div>
  );
}
