import Link from "next/link";
import type { DistrictRisk } from "@/lib/db";
import { t, type Lang } from "@/lib/i18n";
import { districtAnchor } from "@/lib/risk";
import { statusColor, statusIcon, statusLabel } from "@/lib/status";
import PpsLink from "./PpsLink";
import Reveal from "./Reveal";
import StatusChip from "./StatusChip";

/** Districts where a river is at Waspada or worse now, worst first. Honest about what it is: river levels, not floods. */
export default function RiskDistricts({ rows, lang, limit }: { rows: DistrictRisk[]; lang: Lang; limit?: number }) {
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <section aria-labelledby="risk-title" className="mt-10">
      <h2 id="risk-title" className="text-lg font-semibold">
        {t(lang, "riskTitle")} {rows.length > 0 && <span className="num text-muted">({rows.length})</span>}
      </h2>
      <p className="mt-1 text-sm text-muted">{t(lang, "riskIntro")}</p>
      {rows.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-rule bg-deep p-4 text-sm">{t(lang, "riskNone")}</p>
      ) : (
        <Reveal className="mt-3 grid gap-3 sm:grid-cols-2">
          {shown.map((d) => (
            <div
              key={`${d.state_code}-${d.district}`}
              data-reveal
              className="rounded-2xl border border-rule bg-deep p-4"
              style={{ borderLeft: `4px solid ${statusColor(d.worst)}` }}
            >
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={`/negeri/${d.state_code.toLowerCase()}#${districtAnchor(d.district)}`}
                  className="min-w-0 font-semibold leading-snug hover:text-water"
                >
                  {d.district}
                  <span className="block text-xs font-normal text-muted">{lang === "en" ? d.state_name_en : d.state_name_ms}</span>
                </Link>
                <StatusChip status={d.worst} lang={lang} />
              </div>
              <p className="mt-2 text-xs text-muted">
                {t(lang, "riskCount", { n: d.raised, total: d.total })}
                {d.rising > 0 && <span className="text-amaran"> · ↑ {t(lang, "risingN", { n: d.rising })}</span>}
              </p>
              <ul className="mt-2 space-y-1 text-sm">
                {d.rivers.slice(0, 3).map((r) => (
                  <li key={r.id} className="flex items-baseline gap-2">
                    <span aria-hidden style={{ color: statusColor(r.status) }}>
                      {statusIcon(r.status)}
                    </span>
                    <Link href={`/stesen/${encodeURIComponent(r.id)}`} className="min-w-0 flex-1 truncate hover:text-water">
                      {r.name}
                    </Link>
                    <span className="num shrink-0 text-xs text-muted" title={statusLabel(lang, r.status)}>
                      {r.level != null ? `${Number(r.level).toFixed(2)} m` : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Reveal>
      )}
      <p className="mt-3 text-xs text-muted">{t(lang, "riskNote")}</p>
      {rows.length > 0 && <PpsLink lang={lang} />}
    </section>
  );
}
