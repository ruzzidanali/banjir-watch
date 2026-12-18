import { NextResponse, type NextRequest } from "next/server";
import { stationsNear } from "@/lib/db";
import { roundCoord } from "@/lib/geo";

// Malaysia with a margin. Anything else is not a location we have stations for.
const inMalaysia = (lat: number, lon: number) => lat > 0.5 && lat < 8 && lon > 99 && lon < 120;

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lon = Number(req.nextUrl.searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !inMalaysia(lat, lon)) {
    return NextResponse.json({ error: "outside" }, { status: 400 });
  }
  try {
    const rows = await stationsNear(roundCoord(lat), roundCoord(lon));
    return NextResponse.json(rows, { headers: { "Cache-Control": "public, max-age=30, s-maxage=60" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
