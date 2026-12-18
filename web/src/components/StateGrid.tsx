import Link from "next/link";
import type { StateSummary } from "@/lib/db";
import type { Lang } from "@/lib/i18n";
import { statusColor, statusIcon } from "@/lib/status";

/** Every state, its station count, and its worst current status. */
export default function StateGrid({ rows, lang }: { rows: StateSummary[]; lang: Lang }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {rows.map((r) => {
        const worst = r.danger ? "danger" : r.warning ? "warning" : r.alert ? "alert" : "normal";
        const raised = r.danger + r.warning + r.alert;
        return (
          <li key={r.state_code} data-reveal>
            <Link
              href={`/negeri/${r.state_code.toLowerCase()}`}
              className="flex h-full flex-col rounded-xl border border-rule bg-deep p-3 transition-colors hover:border-water/50"
              style={{ borderTop: `3px solid ${statusColor(worst)}` }}
            >
              <span className="font-semibold leading-tight">{lang === "en" ? r.name_en : r.name_ms}</span>
              <span className="mt-1 text-xs text-muted">
                <span className="num">{r.total}</span> {lang === "en" ? "stations" : "stesen"}
              </span>
              {raised > 0 && (
                <span className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                  {(["danger", "warning", "alert"] as const)
                    .filter((k) => r[k] > 0)
                    .map((k) => (
                      <span key={k} style={{ color: statusColor(k) }}>
                        {statusIcon(k)} <span className="num">{r[k]}</span>
                      </span>
                    ))}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
