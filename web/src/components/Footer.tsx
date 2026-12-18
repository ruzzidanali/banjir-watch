import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import { fmtDateTime } from "@/lib/time";

export default function Footer({ lang, newest }: { lang: Lang; newest: string | null }) {
  return (
    <footer className="mx-auto max-w-3xl px-4 pb-28 pt-10 text-xs text-muted md:pb-10">
      <div className="space-y-2 border-t border-rule pt-5">
        <p className="font-medium text-ink">{t(lang, "disclaimer")}</p>
        <p>
          <a href="tel:999" className="font-semibold text-bahaya underline-offset-2 hover:underline">
            {t(lang, "emergency")}
          </a>
        </p>
        <p>
          {t(lang, "latestData")}: <span className="num text-ink">{newest ? fmtDateTime(newest) : "—"}</span>
        </p>
        <p>{t(lang, "source")}</p>
        <p className="flex gap-4 pt-1">
          <Link href="/tentang" className="underline-offset-2 hover:underline">
            {t(lang, "about")}
          </Link>
          <a href="https://github.com/ruzzidanali/banjir-watch" className="underline-offset-2 hover:underline" target="_blank" rel="noreferrer">
            GitHub
          </a>
        </p>
      </div>
    </footer>
  );
}
