import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PpsLink from "@/components/PpsLink";
import Reveal from "@/components/Reveal";
import StationCard from "@/components/StationCard";
import { getLang } from "@/lib/cookies";
import { stationsIn, summary } from "@/lib/db";
import { t } from "@/lib/i18n";
import { nowMs } from "@/lib/time";
import { districtAnchor } from "@/lib/risk";
import { isStateCode } from "@/lib/states";
import { severity, statusColor, statusIcon, statusLabel } from "@/lib/status";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  if (!isStateCode(code)) return {};
  const s = (await summary()).find((r) => r.state_code === code.toUpperCase());
  return { title: s ? s.name_ms : code.toUpperCase() };
}

export default async function StatePage({ params }: Props) {
  const { code } = await params;
  if (!isStateCode(code)) notFound();
  const lang = await getLang();
  const [rows, all] = await Promise.all([stationsIn(code), summary()]);
  const meta = all.find((r) => r.state_code === code.toUpperCase());
  const now = nowMs();

  // Districts in order of their worst station, then by name.
  const byDistrict = new Map<string, typeof rows>();
  for (const r of rows) byDistrict.set(r.district ?? "—", [...(byDistrict.get(r.district ?? "—") ?? []), r]);
  const districts = [...byDistrict.entries()].sort(
    (a, b) => Math.max(...b[1].map((s) => severity(s.status))) - Math.max(...a[1].map((s) => severity(s.status))) || a[0].localeCompare(b[0]),
  );

  return (
    <>
      <Link href="/negeri" className="text-sm text-muted hover:text-ink">
        ← {t(lang, "states")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">
        {t(lang, "stateTitle", { state: meta ? (lang === "en" ? meta.name_en : meta.name_ms) : code.toUpperCase() })}
      </h1>
      {meta && (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <span>{t(lang, "stationsN", { n: meta.total })}</span>
          {(["danger", "warning", "alert"] as const)
            .filter((k) => meta[k] > 0)
            .map((k) => (
              <span key={k} className="font-semibold" style={{ color: statusColor(k) }}>
                {statusIcon(k)} {meta[k]} {statusLabel(lang, k)}
              </span>
            ))}
          {meta.rising > 0 && <span className="text-amaran">↑ {t(lang, "risingN", { n: meta.rising })}</span>}
        </p>
      )}

      <PpsLink lang={lang} />

      {districts.map(([district, list]) => (
        <section key={district} id={districtAnchor(district)} className="mt-8 scroll-mt-20">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
            {t(lang, "district")} {district} <span className="num font-normal">({list.length})</span>
          </h2>
          <Reveal className="mt-3 grid gap-3">
            {list.map((s) => (
              <StationCard
                key={s.jps_id}
                s={{ ...s, thresholds: { normal: s.normal, alert: s.alert, warning: s.warning, danger: s.danger } }}
                lang={lang}
                now={now}
              />
            ))}
          </Reveal>
        </section>
      ))}
    </>
  );
}
