import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import LangToggle from "./LangToggle";
import { LogoMark } from "./Logo";

export default function Header({ lang }: { lang: Lang }) {
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-night/85 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <LogoMark />
          <span>{t(lang, "appName")}</span>
        </Link>
        <nav className="ml-4 hidden gap-5 text-sm text-muted md:flex" aria-label={t(lang, "navMain")}>
          <Link href="/peta" className="hover:text-ink">
            {t(lang, "map")}
          </Link>
          <Link href="/negeri" className="hover:text-ink">
            {t(lang, "states")}
          </Link>
          <Link href="/tentang" className="hover:text-ink">
            {t(lang, "about")}
          </Link>
        </nav>
        <div className="ml-auto">
          <LangToggle lang={lang} />
        </div>
      </div>
    </header>
  );
}
