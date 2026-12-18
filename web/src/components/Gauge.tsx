import { gaugeScale, type Thresholds } from "@/lib/gauge";
import { statusColor, statusLabel } from "@/lib/status";
import { t, type Lang } from "@/lib/i18n";

const ZONE: Record<string, string> = { normal: "normal", alert: "alert", warning: "warning", danger: "danger" };

/**
 * The level on a horizontal staff, with JPS's thresholds ticked. The track is coloured by zone:
 * green below Waspada, then yellow, orange, red past Bahaya.
 */
export default function Gauge({ th, level, lang, labels = false }: { th: Thresholds; level: number | null; lang: Lang; labels?: boolean }) {
  const g = gaugeScale(th, level);
  if (!g) return null;
  const stops = g.ticks.filter((tk) => tk.key !== "normal");
  const zones: { from: number; to: number; color: string }[] = [];
  let from = 0;
  let color = statusColor("normal");
  for (const s of stops) {
    zones.push({ from, to: s.pct, color });
    from = s.pct;
    color = statusColor(ZONE[s.key]);
  }
  zones.push({ from, to: 100, color });

  return (
    <div className={labels ? "pb-9" : ""}>
      <div className="relative h-2.5 rounded-full bg-deep-2" role="img" aria-label={[level != null ? `${t(lang, "levelNow")} ${Number(level).toFixed(2)} m` : null, ...g.ticks.map((tk) => `${statusLabel(lang, tk.key)} ${tk.value.toFixed(2)} m`)].filter(Boolean).join(", ")}>
        {zones.map((z, i) => (
          <span
            key={i}
            className="absolute inset-y-0 first:rounded-l-full last:rounded-r-full"
            style={{ left: `${z.from}%`, width: `${z.to - z.from}%`, background: z.color, opacity: 0.35 }}
          />
        ))}
        {g.ticks.map((tk) => (
          <span key={tk.key} className="absolute -top-0.5 h-3.5 w-px bg-ink/60" style={{ left: `${tk.pct}%` }}>
            {labels && (
              <span className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap text-center text-[10px] leading-tight text-muted">
                {statusLabel(lang, tk.key)}
                <br />
                <span className="num">{tk.value.toFixed(2)}</span>
              </span>
            )}
          </span>
        ))}
        {g.levelPct != null && (
          <span
            className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-night bg-ink shadow"
            style={{ left: `${g.levelPct}%` }}
          />
        )}
      </div>
    </div>
  );
}
