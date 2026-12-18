import Link from "next/link";
import NearMe from "@/components/NearMe";
import Reveal from "@/components/Reveal";
import StateGrid from "@/components/StateGrid";
import StationCard from "@/components/StationCard";
import SummaryStrip from "@/components/SummaryStrip";
import Waterline from "@/components/Waterline";
import { getLang } from "@/lib/cookies";
import { mapPoints, summary } from "@/lib/db";
import { t } from "@/lib/i18n";
import { nowMs } from "@/lib/time";
import { isRaised, severity } from "@/lib/status";

export default async function Home() {
  const lang = await getLang();
  const [rows, points] = await Promise.all([summary(), mapPoints()]);
  const now = nowMs();
  const raised = points
    .filter((p) => isRaised(p.status) && !p.stale)
    .sort((a, b) => severity(b.status) - severity(a.status))
    .slice(0, 5);

  return (
    <>
      <section>
        <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{t(lang, "tagline")}</h1>
        <p className="mt-2 text-muted">{t(lang, "intro")}</p>
        <div className="mt-4">
          <Waterline />
        </div>
      </section>

      <SummaryStrip rows={rows} lang={lang} />

      <NearMe lang={lang} now={now} />

      {raised.length > 0 && (
        <section aria-labelledby="raised-title" className="mt-10">
          <div className="flex items-baseline justify-between">
            <h2 id="raised-title" className="text-lg font-semibold">
              {t(lang, "raisedTitle")}
            </h2>
            <Link href="/senarai?f=raised" className="text-sm text-water underline-offset-2 hover:underline">
              {t(lang, "viewAll")} →
            </Link>
          </div>
          <Reveal className="mt-3 grid gap-3">
            {raised.map((s) => (
              <StationCard key={s.jps_id} s={s} lang={lang} now={now} />
            ))}
          </Reveal>
        </section>
      )}

      <section aria-labelledby="states-title" className="mt-10">
        <div className="flex items-baseline justify-between">
          <h2 id="states-title" className="text-lg font-semibold">
            {t(lang, "pickState")}
          </h2>
          <Link href="/peta" className="text-sm text-water underline-offset-2 hover:underline">
            {t(lang, "viewMap")} →
          </Link>
        </div>
        <Reveal className="mt-3">
          <StateGrid rows={rows} lang={lang} />
        </Reveal>
      </section>
    </>
  );
}
