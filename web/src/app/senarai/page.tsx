import type { Metadata } from "next";
import EmptyState from "@/components/EmptyState";
import Reveal from "@/components/Reveal";
import StationCard from "@/components/StationCard";
import { getLang } from "@/lib/cookies";
import { mapPoints } from "@/lib/db";
import { t } from "@/lib/i18n";
import { nowMs } from "@/lib/time";
import { isRaised, severity, statusLabel } from "@/lib/status";

export const metadata: Metadata = { title: "Senarai stesen" };

const FILTERS = ["raised", "danger", "warning", "alert", "rising"] as const;
type Filter = (typeof FILTERS)[number];

export default async function List({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const lang = await getLang();
  const asked = (await searchParams).f ?? "";
  const f: Filter = (FILTERS as readonly string[]).includes(asked) ? (asked as Filter) : "raised";
  const points = await mapPoints();
  const now = nowMs();
  const rows = points
    .filter((p) => !p.stale && (f === "raised" ? isRaised(p.status) : f === "rising" ? p.trend === "rising" : p.status === f))
    .sort((a, b) => severity(b.status) - severity(a.status) || a.name.localeCompare(b.name));
  const title = f === "raised" ? t(lang, "raisedTitle") : f === "rising" ? t(lang, "risingTitle") : statusLabel(lang, f);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        {title} <span className="num text-muted">({rows.length})</span>
      </h1>
      {rows.length === 0 ? (
        <div className="mt-6">
          <EmptyState title={t(lang, "emptyList")} hint={f === "raised" ? t(lang, "allNormal") : undefined} />
        </div>
      ) : (
        <Reveal className="mt-4 grid gap-3">
          {rows.map((s) => (
            <StationCard key={s.jps_id} s={s} lang={lang} now={now} />
          ))}
        </Reveal>
      )}
    </>
  );
}
