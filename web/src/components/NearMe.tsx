"use client";

import { useCallback, useEffect, useState } from "react";
import type { NearStation } from "@/lib/db";
import { roundCoord } from "@/lib/geo";
import { t, type Lang } from "@/lib/i18n";
import Reveal from "./Reveal";
import StationCard from "./StationCard";

type State =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "loading" }
  | { kind: "error"; msg: string }
  | { kind: "outside" }
  | { kind: "done"; rows: NearStation[]; at: number };

/** 📍 → the nearest stations. Runs by itself when the visitor has already allowed location before. */
export default function NearMe({ lang, now }: { lang: Lang; now: number }) {
  const [st, setSt] = useState<State>({ kind: "idle" });

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setSt({ kind: "error", msg: t(lang, "locationFailed") });
      return;
    }
    setSt({ kind: "locating" });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setSt({ kind: "loading" });
        const lat = roundCoord(pos.coords.latitude);
        const lon = roundCoord(pos.coords.longitude);
        try {
          const res = await fetch(`/api/near?lat=${lat}&lon=${lon}`);
          if (res.status === 400) return setSt({ kind: "outside" });
          if (!res.ok) throw new Error(String(res.status));
          setSt({ kind: "done", rows: (await res.json()) as NearStation[], at: Date.now() });
        } catch {
          setSt({ kind: "error", msg: t(lang, "nearError") });
        }
      },
      (err) => setSt({ kind: "error", msg: t(lang, err.code === err.PERMISSION_DENIED ? "locationDenied" : "locationFailed") }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 5 * 60_000 },
    );
  }, [lang]);

  // On a rainy night, one less tap: if permission was granted before, go straight away.
  useEffect(() => {
    let cancelled = false;
    navigator.permissions
      ?.query({ name: "geolocation" as PermissionName })
      .then((p) => {
        if (!cancelled && p.state === "granted") locate();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locate]);

  const busy = st.kind === "locating" || st.kind === "loading";

  return (
    <section aria-labelledby="near-title" className="mt-8">
      <div className="flex items-center justify-between gap-3">
        <h2 id="near-title" className="text-lg font-semibold">
          {t(lang, "nearTitle")}
        </h2>
        {st.kind === "done" && (
          <button type="button" onClick={locate} className="text-sm text-water underline-offset-2 hover:underline">
            {t(lang, "nearAgain")}
          </button>
        )}
      </div>

      {st.kind !== "done" && (
        <div className="mt-3 rounded-2xl border border-rule bg-deep p-5">
          <button
            type="button"
            onClick={locate}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-water px-4 py-3 font-semibold text-night transition-opacity disabled:opacity-60"
          >
            <span aria-hidden>📍</span>
            {busy ? t(lang, "locating") : t(lang, "nearButton")}
          </button>
          {st.kind === "error" && (
            <p role="alert" className="mt-3 text-sm text-amaran">
              {st.msg}
            </p>
          )}
          {st.kind === "outside" && (
            <p role="alert" className="mt-3 text-sm text-amaran">
              {t(lang, "locationFailed")}
            </p>
          )}
          <p className="mt-3 text-xs text-muted">{t(lang, "nearPrivacy")}</p>
        </div>
      )}

      {st.kind === "done" && (
        <Reveal className="mt-3 grid gap-3">
          {st.rows.map((s) => (
            <StationCard
              key={s.jps_id}
              lang={lang}
              now={st.at || now}
              s={{
                ...s,
                thresholds: { normal: s.normal, alert: s.alert, warning: s.warning, danger: s.danger },
              }}
            />
          ))}
        </Reveal>
      )}
    </section>
  );
}
