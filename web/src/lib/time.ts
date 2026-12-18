import type { Lang } from "./i18n";

/** The current time, read once per render on the server. */
export const nowMs = () => Date.now();

const TZ = "Asia/Kuala_Lumpur";

export const minutesAgo = (iso: string, now: number) => Math.max(0, Math.floor((now - Date.parse(iso)) / 60000));

export function fmtAgo(lang: Lang, mins: number): string {
  const bm = lang === "bm";
  if (mins < 1) return bm ? "baru tadi" : "just now";
  if (mins < 60) return bm ? `${mins} min lalu` : `${mins} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return bm ? `${h} jam lalu` : `${h} h ago`;
  const d = Math.floor(h / 24);
  return bm ? `${d} hari lalu` : `${d} day${d === 1 ? "" : "s"} ago`;
}

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayMonth = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "2-digit", month: "2-digit" });

/** 14:45, Malaysia time. */
export const fmtClock = (iso: string) => clock.format(new Date(iso));
/** 19/12 00:05, Malaysia time. */
export const fmtDateTime = (iso: string) => `${dayMonth.format(new Date(iso))} ${fmtClock(iso)}`;
