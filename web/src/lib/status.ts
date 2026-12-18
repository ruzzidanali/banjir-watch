import type { Lang } from "./i18n";

export type Status = "danger" | "warning" | "alert" | "normal" | "none" | "unknown";
export const STATUSES: Status[] = ["danger", "warning", "alert", "normal", "none", "unknown"];

const RANK: Record<string, number> = { danger: 4, warning: 3, alert: 2, normal: 1 };
export const severity = (s: string) => RANK[s] ?? 0;
export const isRaised = (s: string) => severity(s) >= 2;

const LABELS: Record<Lang, Record<Status, string>> = {
  bm: { danger: "Bahaya", warning: "Amaran", alert: "Waspada", normal: "Normal", none: "Tiada paras", unknown: "Tiada bacaan" },
  en: { danger: "Danger", warning: "Warning", alert: "Alert", normal: "Normal", none: "No thresholds", unknown: "No reading" },
};
export const statusLabel = (lang: Lang, s: string) => LABELS[lang][(s in RANK || s === "none" ? s : "unknown") as Status];

// Shapes as well as colours, so colour is never the only signal.
const ICONS: Record<Status, string> = { danger: "▲", warning: "◆", alert: "●", normal: "○", none: "–", unknown: "?" };
export const statusIcon = (s: string) => ICONS[(s in ICONS ? s : "unknown") as Status];

const COLOURS: Record<Status, string> = {
  danger: "#F0464B",
  warning: "#F5892B",
  alert: "#F2C53D",
  normal: "#35C27A",
  none: "#7D93A3",
  unknown: "#5B6E7C",
};
export const statusColor = (s: string) => COLOURS[(s in COLOURS ? s : "unknown") as Status];
