import Link from "next/link";
import { fmtDistance } from "@/lib/geo";
import { t, type Lang } from "@/lib/i18n";
import { statusColor } from "@/lib/status";
import type { Thresholds } from "@/lib/gauge";
import Ago from "./Ago";
import Gauge from "./Gauge";
import StatusChip from "./StatusChip";
import Trend from "./Trend";

export type CardStation = {
  jps_id: string;
  name: string;
  district: string;
  main_basin?: string | null;
  level: number | null;
  status: string;
  trend: string;
  change_1h?: number | null;
  observed_at: string | null;
  stale: boolean;
  approx: boolean;
  distance_km?: number;
  thresholds?: Thresholds;
};

/** One station: status, level, how it's moving, and how fresh the reading is. */
export default function StationCard({ s, lang, now }: { s: CardStation; lang: Lang; now: number }) {
  return (
    <Link
      href={`/stesen/${encodeURIComponent(s.jps_id)}`}
      data-reveal
      className={`block rounded-2xl border border-rule bg-deep p-4 transition-colors hover:border-water/50 ${s.stale ? "opacity-60" : ""}`}
      style={{ borderLeft: `4px solid ${statusColor(s.status)}` }}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{s.name}</p>
          <p className="mt-0.5 truncate text-xs text-muted">
            {[s.district, s.main_basin].filter(Boolean).join(" · ")}
            {s.distance_km != null && <span className="num"> · {fmtDistance(s.distance_km, s.approx)}</span>}
          </p>
        </div>
        <StatusChip status={s.status} lang={lang} />
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="num text-2xl font-semibold">
          {s.level != null ? Number(s.level).toFixed(2) : "—"}
          <span className="ml-1 text-sm font-normal text-muted">m</span>
        </p>
        <Trend trend={s.trend} change={s.change_1h ?? null} lang={lang} />
      </div>
      {s.thresholds && (
        <div className="mt-3">
          <Gauge th={s.thresholds} level={s.level} lang={lang} />
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
        <Ago iso={s.observed_at} lang={lang} now={now} />
        {s.stale && <span className="rounded bg-deep-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted">{t(lang, "stale")}</span>}
        {s.approx && <span className="rounded border border-dashed border-muted/50 px-1.5 py-0.5 text-[10px] text-muted">{t(lang, "approx")}</span>}
      </div>
    </Link>
  );
}
