import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Ago from "@/components/Ago";
import DirectionsMenu from "@/components/DirectionsMenu";
import Gauge from "@/components/Gauge";
import LevelChart from "@/components/LevelChart";
import StatusChip from "@/components/StatusChip";
import Trend from "@/components/Trend";
import { getLang } from "@/lib/cookies";
import { stationDetail, stationHistory } from "@/lib/db";
import { t } from "@/lib/i18n";
import { nowMs } from "@/lib/time";
import { statusColor } from "@/lib/status";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ jam?: string }> };

// JPS graph ids: digits, letters, _ . - and, for a few stations, a space ("SG MUAR").
const validId = (id: string) => /^[A-Za-z0-9_. -]{1,40}$/.test(id);
const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return "";
  }
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = decode((await params).id);
  if (!validId(id)) return {};
  const s = await stationDetail(id);
  return s ? { title: s.name, description: `${s.name}, ${s.district}, ${s.state_name_ms}` } : {};
}

export default async function StationPage({ params, searchParams }: Props) {
  const id = decode((await params).id);
  if (!validId(id)) notFound();
  const hours = (await searchParams).jam === "168" ? 168 : 24;
  const lang = await getLang();
  const [s, history] = await Promise.all([stationDetail(id), stationHistory(id, hours)]);
  if (!s) notFound();
  const now = nowMs();
  const th = { normal: s.normal, alert: s.alert, warning: s.warning, danger: s.danger };
  const toDanger = s.level != null && s.danger != null ? Number(s.danger) - Number(s.level) : null;
  const c = statusColor(s.status);

  return (
    <>
      <Link href={`/negeri/${s.state_code.toLowerCase()}`} className="text-sm text-muted hover:text-ink">
        ← {lang === "en" ? s.state_name_en : s.state_name_ms}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-tight">{s.name}</h1>
      <p className="mt-1 text-sm text-muted">
        {[s.district, s.main_basin, s.sub_basin].filter(Boolean).join(" · ")}
      </p>

      <section
        className={`mt-5 rounded-2xl border p-5 ${s.stale ? "opacity-70" : ""}`}
        style={{ borderColor: `${c}66`, background: `linear-gradient(180deg, ${c}1a, transparent 70%), var(--color-deep)` }}
      >
        <div className="flex items-start justify-between gap-3">
          <StatusChip status={s.status} lang={lang} large />
          <Trend trend={s.trend} change={s.change_1h} lang={lang} />
        </div>
        <p className="num mt-4 text-5xl font-semibold tracking-tight">
          {s.level != null ? Number(s.level).toFixed(2) : "—"}
          <span className="ml-2 text-lg font-normal text-muted">m</span>
        </p>
        {toDanger != null && (
          <p className="mt-1 text-sm font-medium" style={{ color: toDanger <= 0 ? statusColor("danger") : undefined }}>
            {toDanger > 0 ? t(lang, "belowDanger", { d: toDanger.toFixed(2) }) : t(lang, "aboveDanger", { d: Math.abs(toDanger).toFixed(2) })}
          </p>
        )}
        <div className="mt-2">
          <Ago iso={s.observed_at} lang={lang} now={now} />
        </div>
        {s.stale && <p className="mt-3 rounded-lg bg-deep-2 px-3 py-2 text-sm text-ink">{t(lang, "staleHint")}</p>}

        <div className="mt-6">
          {s.normal == null && s.alert == null && s.warning == null && s.danger == null ? (
            <p className="text-sm text-muted">{t(lang, "noThresholds")}</p>
          ) : (
            <>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">{t(lang, "thresholds")}</p>
              <Gauge th={th} level={s.level} lang={lang} labels />
            </>
          )}
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-rule bg-deep p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{t(lang, "chartTitle")}</h2>
          <div className="flex rounded-full border border-rule p-0.5 text-xs font-semibold" role="group" aria-label={t(lang, "chartTitle")}>
            {[
              { h: 24, label: t(lang, "hours24"), href: `?jam=24` },
              { h: 168, label: t(lang, "days7"), href: `?jam=168` },
            ].map((o) => (
              <Link
                key={o.h}
                href={o.href}
                scroll={false}
                aria-current={hours === o.h ? "true" : undefined}
                className={`rounded-full px-3 py-1 ${hours === o.h ? "bg-ink text-night" : "text-muted hover:text-ink"}`}
              >
                {o.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-3">
          <LevelChart points={history} th={th} lang={lang} hours={hours} />
        </div>
      </section>

      {s.approx && (
        <p className="mt-6 rounded-lg border border-dashed border-muted/40 px-3 py-2 text-xs text-muted">
          <span className="font-semibold text-ink">{t(lang, "approx")}.</span> {t(lang, "approxHint", { d: s.district })}
        </p>
      )}
      <section className="mt-6 flex flex-wrap items-center gap-3">
        {!s.approx && <DirectionsMenu lat={s.lat} lon={s.lon} lang={lang} />}
        <a
          href={`https://publicinfobanjir.water.gov.my/index.php/wl-graph/?stationid=${encodeURIComponent(s.jps_id)}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-rule px-4 py-2 text-sm text-muted hover:text-ink"
        >
          {t(lang, "infoBanjir")} ↗
        </a>
      </section>

      <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        {[
          [t(lang, "state"), lang === "en" ? s.state_name_en : s.state_name_ms],
          [t(lang, "district"), s.district],
          [t(lang, "basin"), s.main_basin],
          [t(lang, "stationCode"), s.station_code],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="mt-0.5">{v}</dd>
            </div>
          ))}
      </dl>
    </>
  );
}
