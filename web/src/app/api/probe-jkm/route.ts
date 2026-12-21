// Temporary: can JKM InfoBencana be reached from Vercel's Singapore region? (Supabase in Tokyo times out.)
// Fixed list of JKM addresses only. Remove once the evacuation-centre feed is decided.
import { NextResponse } from "next/server";

export const preferredRegion = "sin1";
export const dynamic = "force-dynamic";

const URLS = [
  "https://infobencanajkmv2.jkm.gov.my/",
  "https://infobencanajkmv2.jkm.gov.my/api/pusat-buka.php?a=0&b=0",
  "https://infobencanajkmv2.jkm.gov.my/api/data-dashboard-table-pps.php?a=0&b=0",
  "https://infobencana.jkm.gov.my/",
];

async function probe(url: string) {
  const started = Date.now();
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "BanjirWatch/1.0 (public flood info; +https://github.com/ruzzidanali/banjir-watch)" },
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    const body = await res.text();
    return {
      url,
      status: res.status,
      ms: Date.now() - started,
      type: res.headers.get("content-type"),
      length: body.length,
      head: body.replace(/\s+/g, " ").slice(0, 600),
      links: [...new Set(body.match(/[\w./-]*(?:api|\.php|json)[\w./?=&-]*/gi) ?? [])].slice(0, 40),
    };
  } catch (e) {
    return { url, error: String(e), ms: Date.now() - started };
  }
}

export async function GET() {
  const results = await Promise.all(URLS.map(probe));
  return NextResponse.json({ region: process.env.VERCEL_REGION ?? "local", results });
}
