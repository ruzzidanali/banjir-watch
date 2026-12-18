import type { Metadata } from "next";
import Reveal from "@/components/Reveal";
import StateGrid from "@/components/StateGrid";
import { getLang } from "@/lib/cookies";
import { summary } from "@/lib/db";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: "Negeri" };

export default async function States() {
  const lang = await getLang();
  const rows = await summary();
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t(lang, "pickState")}</h1>
      <Reveal className="mt-4">
        <StateGrid rows={rows} lang={lang} />
      </Reveal>
    </>
  );
}
