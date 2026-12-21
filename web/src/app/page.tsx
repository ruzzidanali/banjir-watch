import Link from "next/link";
import NearMe from "@/components/NearMe";
import StateGrid from "@/components/StateGrid";
import Reveal from "@/components/Reveal";
import RiskDistricts from "@/components/RiskDistricts";
import SummaryStrip from "@/components/SummaryStrip";
import Waterline from "@/components/Waterline";
import { getLang } from "@/lib/cookies";
import { districtRisk, summary } from "@/lib/db";
import { t } from "@/lib/i18n";
import { nowMs } from "@/lib/time";

export default async function Home() {
  const lang = await getLang();
  const [rows, risk] = await Promise.all([summary(), districtRisk()]);
  const now = nowMs();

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

      <RiskDistricts rows={risk} lang={lang} limit={6} />
      {risk.length > 0 && (
        <p className="mt-3 flex gap-4 text-sm">
          <Link href="/peta" className="text-water underline-offset-2 hover:underline">
            {t(lang, "viewMap")} →
          </Link>
          <Link href="/senarai?f=raised" className="text-water underline-offset-2 hover:underline">
            {t(lang, "raisedTitle")} →
          </Link>
        </p>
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
