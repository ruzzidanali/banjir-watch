import { t, type Lang } from "@/lib/i18n";

// JKM's own portal only answers from inside Malaysia and is often slow, so link to the official
// malaysia.gov.my service page, which leads to JKM's "Semakan PPS Aktif" check.
const PPS_URL = "https://www.malaysia.gov.my/my/digital-services/semakan-pusat-pemindahan-sementara-pps-aktif";

/** Where to find open evacuation centres: we can't fetch that data, so we point to the people who publish it. */
export default function PpsLink({ lang }: { lang: Lang }) {
  return (
    <aside className="mt-6 rounded-2xl border border-rule bg-deep p-4">
      <h2 className="text-sm font-semibold">🏫 {t(lang, "ppsTitle")}</h2>
      <p className="mt-1 text-sm text-muted">{t(lang, "ppsText")}</p>
      <a
        href={PPS_URL}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-block rounded-full border border-water/50 px-4 py-1.5 text-sm font-medium text-water hover:bg-water/10"
      >
        {t(lang, "ppsLink")} ↗
      </a>
    </aside>
  );
}
