import { t, type Lang } from "@/lib/i18n";

const ARROWS: Record<string, string> = { rising: "↑", falling: "↓", steady: "→" };

/** ↑ Rising +0.12 m in 1 h. Rising is the one that matters, so it gets the colour. */
export default function Trend({ trend, change, lang }: { trend: string; change: number | null; lang: Lang }) {
  if (!(trend in ARROWS)) return <span className="text-xs text-muted">{t(lang, "trend_unknown")}</span>;
  const d = change == null ? null : `${change > 0 ? "+" : ""}${Number(change).toFixed(2)}`;
  return (
    <span className={`inline-flex items-baseline gap-1 text-xs ${trend === "rising" ? "font-semibold text-amaran" : "text-muted"}`}>
      <span aria-hidden className="text-sm">
        {ARROWS[trend]}
      </span>
      {t(lang, `trend_${trend}`)}
      {d && <span className="num">· {t(lang, "change1h", { d })}</span>}
    </span>
  );
}
