"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import type { Map as MLMap } from "maplibre-gl";
import type { DistrictRisk, MapPoint, StateSummary } from "@/lib/db";
import { t, type Lang } from "@/lib/i18n";
import { riskRadiusStops } from "@/lib/risk";
import { statusColor, statusIcon, statusLabel } from "@/lib/status";
import Ago from "./Ago";
import StatusChip from "./StatusChip";
import Trend from "./Trend";

// Free OpenStreetMap vector tiles, no key. A light, quiet base so the status colours carry the map.
const STYLE = "https://tiles.openfreemap.org/styles/positron";
const COLOR = ["match", ["get", "status"], "danger", statusColor("danger"), "warning", statusColor("warning"), "alert", statusColor("alert"), "normal", statusColor("normal"), "none", statusColor("none"), statusColor("unknown")];
const SEV = ["match", ["get", "status"], "danger", 4, "warning", 3, "alert", 2, "normal", 1, 0];

type Bounds = [[number, number], [number, number]];
const boundsOf = (pts: MapPoint[]): Bounds | null => {
  if (pts.length === 0) return null;
  let w = 180, s = 90, e = -180, n = -90;
  for (const p of pts) {
    w = Math.min(w, p.lon); e = Math.max(e, p.lon); s = Math.min(s, p.lat); n = Math.max(n, p.lat);
  }
  return [[w, s], [e, n]];
};

export default function MapView({ points, states, risk, lang, now }: { points: MapPoint[]; states: StateSummary[]; risk: DistrictRisk[]; lang: Lang; now: number }) {
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [state, setState] = useState("");
  const byId = useMemo(() => new Map(points.map((p) => [p.jps_id, p])), [points]);
  const sel = selected ? byId.get(selected) ?? null : null;

  useEffect(() => {
    let cancelled = false;
    let pulse: gsap.core.Tween | null = null;
    import("maplibre-gl")
      .then((ml) => {
        if (cancelled || !box.current) return;
        const map = new ml.Map({
          container: box.current,
          style: STYLE,
          bounds: boundsOf(points) ?? [[99.6, 0.85], [119.3, 7.4]],
          fitBoundsOptions: { padding: 40 },
          attributionControl: { compact: true },
          dragRotate: false,
        });
        mapRef.current = map;
        map.touchZoomRotate.disableRotation();
        map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        map.addControl(new ml.GeolocateControl({ positionOptions: { enableHighAccuracy: false }, trackUserLocation: false }), "top-right");
        map.on("error", (e) => {
          if (!map.isStyleLoaded()) {
            console.error(e.error);
            setFailed(true);
          }
        });
        map.on("load", () => {
          map.addSource("st", {
            type: "geojson",
            data: {
              type: "FeatureCollection",
              features: points.map((p) => ({
                type: "Feature",
                geometry: { type: "Point", coordinates: [p.lon, p.lat] },
                properties: { id: p.jps_id, status: p.status, approx: p.approx, stale: p.stale, state: p.state_code },
              })),
            },
          });
          // Kawasan berisiko: a soft disc about 12 km around each district with a river at Waspada or worse.
          map.addSource("risk", {
            type: "geojson",
            data: {
              type: "FeatureCollection",
              features: risk.map((d) => ({
                type: "Feature",
                geometry: { type: "Point", coordinates: [d.lon, d.lat] },
                properties: { status: d.worst, state: d.state_code },
              })),
            },
          });
          const [za, ra, zb, rb] = riskRadiusStops(12);
          map.addLayer({
            id: "risk",
            type: "circle",
            source: "risk",
            paint: {
              "circle-radius": ["interpolate", ["exponential", 2], ["zoom"], za, ra, zb, rb] as never,
              "circle-color": COLOR as never,
              "circle-opacity": 0.16,
              "circle-stroke-color": COLOR as never,
              "circle-stroke-width": 1.5,
              "circle-stroke-opacity": 0.55,
            },
          });
          map.addLayer({
            id: "pulse",
            type: "circle",
            source: "st",
            filter: ["all", ["==", ["get", "status"], "danger"], ["!", ["get", "stale"]]],
            paint: { "circle-color": statusColor("danger"), "circle-radius": 10, "circle-opacity": 0.35 },
          });
          map.addLayer({
            id: "dots",
            type: "circle",
            source: "st",
            layout: { "circle-sort-key": SEV as never },
            paint: {
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, ["case", [">=", SEV, 2], 5, 3.5], 10, ["case", [">=", SEV, 2], 9, 7], 14, 11] as never,
              "circle-color": COLOR as never,
              "circle-opacity": ["case", ["get", "stale"], ["case", ["get", "approx"], 0.1, 0.4], ["case", ["get", "approx"], 0.22, 1]] as never,
              "circle-stroke-color": ["case", ["get", "approx"], COLOR, "#ffffff"] as never,
              "circle-stroke-width": ["case", ["get", "approx"], 2, 1.2] as never,
              "circle-stroke-opacity": ["case", ["get", "stale"], 0.45, 1] as never,
            },
          });
          map.on("click", "dots", (e) => {
            const id = e.features?.[0]?.properties?.id;
            if (typeof id === "string") setSelected(id);
          });
          map.on("click", (e) => {
            if (map.queryRenderedFeatures(e.point, { layers: ["dots"] }).length === 0) setSelected(null);
          });
          map.on("mouseenter", "dots", () => (map.getCanvas().style.cursor = "pointer"));
          map.on("mouseleave", "dots", () => (map.getCanvas().style.cursor = ""));

          // Bahaya stations breathe, so they are found first. Still for reduced motion.
          if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            const o = { r: 8, a: 0.5 };
            pulse = gsap.to(o, {
              r: 24,
              a: 0,
              duration: 1.6,
              ease: "power1.out",
              repeat: -1,
              onUpdate: () => {
                if (!map.getLayer("pulse")) return;
                map.setPaintProperty("pulse", "circle-radius", o.r);
                map.setPaintProperty("pulse", "circle-opacity", o.a);
              },
            });
          }
          setReady(true);
        });
      })
      .catch((e) => {
        console.error(e);
        setFailed(true);
      });
    return () => {
      cancelled = true;
      pulse?.kill();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [points, risk]);

  // State filter: show only that state's stations and fly to them.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const f = state ? ["==", ["get", "state"], state] : null;
    map.setFilter("dots", f as never);
    map.setFilter("risk", f as never);
    map.setFilter("pulse", (f ? ["all", f, ["==", ["get", "status"], "danger"], ["!", ["get", "stale"]]] : ["all", ["==", ["get", "status"], "danger"], ["!", ["get", "stale"]]]) as never);
    const b = boundsOf(state ? points.filter((p) => p.state_code === state) : points);
    if (b) map.fitBounds(b, { padding: 50, maxZoom: 11, duration: 700 });
  }, [state, ready, points]);

  // Slide the station sheet up.
  useEffect(() => {
    if (!sel || !sheet.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(sheet.current, { yPercent: 100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.35, ease: "power2.out" });
  }, [sel]);

  return (
    <div className="relative h-full w-full">
      {/* Inline position: MapLibre's stylesheet sets .maplibregl-map { position: relative }, which would collapse it. */}
      <div ref={box} role="region" className="bg-deep" style={{ position: "absolute", inset: 0 }} aria-label={t(lang, "map")} />

      {!ready && !failed && <p className="absolute inset-0 grid place-items-center text-sm text-muted">{t(lang, "mapLoading")}</p>}
      {failed && <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-amaran">{t(lang, "mapFailed")}</p>}

      <div className="absolute left-3 top-3 z-10 flex max-w-[60%] flex-col gap-2">
        <select
          value={state}
          onChange={(e) => {
            setState(e.target.value);
            setSelected(null);
          }}
          className="rounded-xl border border-rule bg-deep/95 px-3 py-2 text-sm text-ink shadow-lg backdrop-blur"
          aria-label={t(lang, "pickState")}
        >
          <option value="">{t(lang, "mapAll")}</option>
          {states.map((s) => (
            <option key={s.state_code} value={s.state_code}>
              {lang === "en" ? s.name_en : s.name_ms}
            </option>
          ))}
        </select>
        <details className="rounded-xl border border-rule bg-deep/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
          <summary className="cursor-pointer font-semibold text-muted">{t(lang, "legend")}</summary>
          <ul className="mt-2 space-y-1">
            {(["danger", "warning", "alert", "normal", "none"] as const).map((k) => (
              <li key={k} className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: statusColor(k) }} />
                {statusIcon(k)} {statusLabel(lang, k)}
              </li>
            ))}
            <li className="flex items-center gap-2 pt-1 text-muted">
              <span className="inline-block h-3.5 w-3.5 rounded-full border border-amaran/60 bg-amaran/20" />
              {t(lang, "legendRisk")}
            </li>
            <li className="text-muted">{t(lang, "legendApprox")}</li>
            <li className="text-muted">{t(lang, "legendStale")}</li>
          </ul>
        </details>
      </div>

      {sel && (
        <div ref={sheet} className="absolute inset-x-2 bottom-2 z-20 mx-auto max-w-md rounded-2xl border border-rule bg-deep/97 p-4 shadow-2xl backdrop-blur">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-snug">{sel.name}</p>
              <p className="mt-0.5 text-xs text-muted">{sel.district}</p>
            </div>
            <button type="button" onClick={() => setSelected(null)} className="-m-1 p-1 text-muted hover:text-ink" aria-label={t(lang, "close")}>
              ✕
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="num text-2xl font-semibold">
              {sel.level != null ? Number(sel.level).toFixed(2) : "—"}
              <span className="ml-1 text-sm font-normal text-muted">m</span>
            </p>
            <StatusChip status={sel.status} lang={lang} />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <Trend trend={sel.trend} change={null} lang={lang} />
            <Ago iso={sel.observed_at} lang={lang} now={now} />
          </div>
          {(sel.approx || sel.stale) && (
            <p className="mt-2 text-xs text-muted">{[sel.stale && t(lang, "stale"), sel.approx && t(lang, "approx")].filter(Boolean).join(" · ")}</p>
          )}
          <Link href={`/stesen/${encodeURIComponent(sel.jps_id)}`} className="mt-3 block rounded-xl bg-water py-2.5 text-center text-sm font-semibold text-night">
            {t(lang, "openStation")} →
          </Link>
        </div>
      )}
    </div>
  );
}
