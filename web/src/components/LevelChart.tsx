import { buildChart, type Point } from "@/lib/chart";
import type { Thresholds } from "@/lib/gauge";
import { t, type Lang } from "@/lib/i18n";
import { statusColor, statusLabel } from "@/lib/status";
import { fmtClock, fmtDateTime } from "@/lib/time";

const W = 640;
const H = 220;
const PAD = { l: 48, r: 12, t: 12, b: 26 };
const ZONE: Record<string, string> = { normal: "normal", alert: "alert", warning: "warning", danger: "danger" };

/** Level over time with JPS's threshold lines. Drawn on the server as plain SVG. */
export default function LevelChart({ points, th, lang, hours }: { points: Point[]; th: Thresholds; lang: Lang; hours: number }) {
  const c = buildChart(points, th, { width: W - PAD.l - PAD.r, height: H - PAD.t - PAD.b });
  if (!c) return <p className="rounded-xl border border-dashed border-rule p-6 text-center text-sm text-muted">{t(lang, "noHistory")}</p>;

  const span = c.tEnd - c.tStart;
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const ms = c.tStart + span * f;
    const iso = new Date(ms).toISOString();
    return { x: f * (W - PAD.l - PAD.r), label: hours > 24 ? fmtDateTime(iso).split(" ")[0] : fmtClock(iso) };
  });

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${t(lang, "chartTitle")}: ${c.last ? c.last.level.toFixed(2) : ""} m`}>
        <g transform={`translate(${PAD.l},${PAD.t})`}>
          {c.yTicks.map((yt) => (
            <g key={yt.y}>
              <line x1={0} x2={W - PAD.l - PAD.r} y1={yt.y} y2={yt.y} stroke="#1f3445" strokeWidth={1} />
              <text x={-8} y={yt.y + 4} textAnchor="end" fontSize={11} fill="#8aa0b0" className="num">
                {yt.value.toFixed(2)}
              </text>
            </g>
          ))}
          {c.lines.map((l) => (
            <g key={l.key}>
              <line x1={0} x2={W - PAD.l - PAD.r} y1={l.y} y2={l.y} stroke={statusColor(ZONE[l.key])} strokeWidth={1.5} strokeDasharray="6 4" />
              <text x={W - PAD.l - PAD.r - 4} y={l.y - 5} textAnchor="end" fontSize={11} fontWeight={600} fill={statusColor(ZONE[l.key])}>
                {statusLabel(lang, l.key)} {l.value.toFixed(2)}
              </text>
            </g>
          ))}
          <path d={c.path} fill="none" stroke="#4cc3f0" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          {c.last && <circle cx={c.last.x} cy={c.last.y} r={5} fill="#4cc3f0" stroke="#08121a" strokeWidth={2} />}
          {xTicks.map((xt, i) => (
            <text
              key={i}
              x={xt.x}
              y={H - PAD.t - PAD.b + 18}
              textAnchor={i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle"}
              fontSize={11}
              fill="#8aa0b0"
            >
              {xt.label}
            </text>
          ))}
        </g>
      </svg>
      {c.offChart.length > 0 && (
        <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {c.offChart.map((o) => (
            <span key={o.key} style={{ color: statusColor(ZONE[o.key]) }}>
              {t(lang, "offChart", { name: statusLabel(lang, o.key), v: o.value.toFixed(2) })}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
