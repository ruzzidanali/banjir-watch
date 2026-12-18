import Link from "next/link";
import type { StateSummary } from "@/lib/db";
import { t, type Lang } from "@/lib/i18n";
import { statusColor, statusIcon, statusLabel } from "@/lib/status";
import CountUp from "./CountUp";

/** Malaysia-wide: how many stations are at Bahaya, Amaran, Waspada, and how many are rising. */
export default function SummaryStrip({ rows, lang }: { rows: StateSummary[]; lang: Lang }) {
  const sum = (k: "danger" | "warning" | "alert" | "rising" | "total") => rows.reduce((a, r) => a + r[k], 0);
  const raised = sum("danger") + sum("warning") + sum("alert");
  const tiles = [
    { key: "danger", n: sum("danger"), href: "/senarai?f=danger" },
    { key: "warning", n: sum("warning"), href: "/senarai?f=warning" },
    { key: "alert", n: sum("alert"), href: "/senarai?f=alert" },
  ] as const;
  return (
    <section aria-labelledby="summary-title" className="mt-6 rounded-2xl border border-rule bg-deep p-4">
      <div className="flex items-baseline justify-between">
        <h2 id="summary-title" className="text-sm font-semibold uppercase tracking-wider text-muted">
          {t(lang, "summaryTitle")}
        </h2>
        <span className="text-xs text-muted">{t(lang, "stationsN", { n: sum("total") })}</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {tiles.map((tile) => {
          const c = statusColor(tile.key);
          return (
            <Link
              key={tile.key}
              href={tile.href}
              className="rounded-xl p-3 transition-transform hover:-translate-y-0.5"
              style={{ background: `${c}${tile.n > 0 ? "26" : "0f"}`, boxShadow: `inset 0 0 0 1px ${c}${tile.n > 0 ? "66" : "22"}` }}
            >
              <CountUp value={tile.n} className="block text-3xl font-semibold" />
              <span className="mt-1 flex items-center gap-1 text-xs font-semibold" style={{ color: c }}>
                <span aria-hidden>{statusIcon(tile.key)}</span>
                {statusLabel(lang, tile.key)}
              </span>
            </Link>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted">
        {raised === 0 ? (
          t(lang, "allNormal")
        ) : (
          <Link href="/senarai?f=raised" className="text-water underline-offset-2 hover:underline">
            {t(lang, "viewAll")} →
          </Link>
        )}
        {sum("rising") > 0 && (
          <Link href="/senarai?f=rising" className="ml-3 text-amaran underline-offset-2 hover:underline">
            ↑ {t(lang, "risingN", { n: sum("rising") })}
          </Link>
        )}
      </p>
    </section>
  );
}
