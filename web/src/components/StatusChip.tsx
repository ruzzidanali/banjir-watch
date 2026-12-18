import { statusColor, statusIcon, statusLabel } from "@/lib/status";
import type { Lang } from "@/lib/i18n";

/** Status word + shape + colour, so it reads without colour too. */
export default function StatusChip({ status, lang, large = false }: { status: string; lang: Lang; large?: boolean }) {
  const c = statusColor(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${large ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs"}`}
      style={{ color: c, background: `${c}1f`, boxShadow: `inset 0 0 0 1px ${c}55` }}
    >
      <span aria-hidden>{statusIcon(status)}</span>
      {statusLabel(lang, status)}
    </span>
  );
}
