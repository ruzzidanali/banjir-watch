import type { Metadata } from "next";
import { getLang } from "@/lib/cookies";
import { statusColor, statusIcon, statusLabel } from "@/lib/status";

export const metadata: Metadata = { title: "Tentang" };

const copy = {
  bm: {
    title: "Tentang Banjir Watch",
    what: "Banjir Watch menunjukkan paras air sungai terkini di seluruh Malaysia, supaya sesiapa sahaja boleh lihat dengan cepat sama ada sungai berhampiran sedang naik.",
    notOfficialTitle: "Bukan amaran rasmi",
    notOfficial:
      "Laman ini tidak menggantikan amaran rasmi. Jika diarahkan berpindah, ikut arahan Agensi Pengurusan Bencana Negara (NADMA), Angkatan Pertahanan Awam (APM), polis dan pihak berkuasa tempatan. Dalam kecemasan, hubungi 999.",
    dataTitle: "Dari mana data ini?",
    data: "Bacaan diambil daripada laman Public InfoBanjir Jabatan Pengairan dan Saliran (JPS) setiap 15 minit, satu permintaan bagi setiap negeri. Paras Normal, Waspada, Amaran dan Bahaya ialah paras yang diterbitkan oleh JPS bagi setiap stesen. Bacaan disimpan selama 7 hari.",
    levelsTitle: "Maksud status",
    levels: {
      normal: "Di bawah paras Waspada.",
      alert: "Mencapai paras Waspada. Pantau keadaan.",
      warning: "Mencapai paras Amaran. Bersedia untuk berpindah.",
      danger: "Mencapai paras Bahaya. Ikut arahan pihak berkuasa.",
    },
    trendTitle: "Naik, turun, stabil",
    trend: "Trend membandingkan bacaan terkini dengan bacaan kira-kira sejam sebelumnya. Perubahan 2 cm atau kurang dikira stabil.",
    staleTitle: "Data lama",
    stale: "Setiap bacaan menunjukkan masanya. Stesen yang tiada bacaan baharu lebih 2 jam dipudarkan dan ditanda \"Data lama\". Jika sistem kami gagal mengambil data lebih 45 minit, jalur merah dipaparkan di atas setiap halaman.",
    approxTitle: "Lokasi anggaran",
    approx: "JPS tidak menerbitkan koordinat untuk kira-kira separuh stesen. Stesen itu diletakkan di tengah daerahnya dan ditanda \"Lokasi anggaran\"; jaraknya ditunjukkan dengan tanda ~.",
    privacyTitle: "Privasi",
    privacy: "Tiada akaun, tiada penjejak. Lokasi anda digunakan pada telefon anda sahaja; untuk mencari stesen berdekatan, hanya kedudukan yang dibundarkan kepada kira-kira 100 m dihantar, dan ia tidak disimpan.",
    creditTitle: "Penghargaan",
    credit: "Data paras air: Jabatan Pengairan dan Saliran Malaysia (JPS), Public InfoBanjir. Koordinat stesen: data.gov.my. Peta: OpenFreeMap, © OpenStreetMap contributors.",
  },
  en: {
    title: "About Banjir Watch",
    what: "Banjir Watch shows live river levels across Malaysia, so anyone can quickly see whether a river near them is rising.",
    notOfficialTitle: "Not an official warning",
    notOfficial:
      "This site does not replace official warnings. If you're told to evacuate, follow the National Disaster Management Agency (NADMA), the Civil Defence Force (APM), the police and local authorities. In an emergency, call 999.",
    dataTitle: "Where does the data come from?",
    data: "Readings come from the Department of Irrigation and Drainage (JPS) Public InfoBanjir site every 15 minutes, one request per state. The Normal, Alert, Warning and Danger levels are the ones JPS publishes for each station. Readings are kept for 7 days.",
    levelsTitle: "What the statuses mean",
    levels: {
      normal: "Below the Alert level.",
      alert: "Reached the Alert level. Keep watching.",
      warning: "Reached the Warning level. Get ready to move.",
      danger: "Reached the Danger level. Follow the authorities' instructions.",
    },
    trendTitle: "Rising, falling, steady",
    trend: "The trend compares the latest reading with one about an hour earlier. A change of 2 cm or less counts as steady.",
    staleTitle: "Old data",
    stale: "Every reading shows its time. A station with no new reading for over 2 hours is faded and marked \"Old data\". If our system fails to fetch data for over 45 minutes, a red bar appears at the top of every page.",
    approxTitle: "Approximate locations",
    approx: "JPS doesn't publish coordinates for about half of its stations. Those are placed at the centre of their district and marked \"Approximate location\"; their distance is shown with a ~.",
    privacyTitle: "Privacy",
    privacy: "No accounts, no trackers. Your location is used on your phone only; to find nearby stations, only a position rounded to about 100 m is sent, and it isn't stored.",
    creditTitle: "Credits",
    credit: "Water level data: Department of Irrigation and Drainage Malaysia (JPS), Public InfoBanjir. Station coordinates: data.gov.my. Map: OpenFreeMap, © OpenStreetMap contributors.",
  },
};

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-lg font-semibold">{children}</h2>;
}

export default async function About() {
  const lang = await getLang();
  const c = copy[lang];
  return (
    <article className="leading-relaxed">
      <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
      <p className="mt-3 text-muted">{c.what}</p>

      <div className="mt-6 rounded-2xl border border-bahaya/40 bg-bahaya/10 p-4">
        <h2 className="font-semibold">{c.notOfficialTitle}</h2>
        <p className="mt-1 text-sm">{c.notOfficial}</p>
        <a href="tel:999" className="mt-3 inline-block rounded-full bg-bahaya px-4 py-1.5 text-sm font-semibold text-white">
          999
        </a>
      </div>

      <H>{c.dataTitle}</H>
      <p className="mt-2 text-muted">{c.data}</p>

      <H>{c.levelsTitle}</H>
      <ul className="mt-3 space-y-2">
        {(["normal", "alert", "warning", "danger"] as const).map((k) => (
          <li key={k} className="flex gap-3 text-sm">
            <span className="w-24 shrink-0 font-semibold" style={{ color: statusColor(k) }}>
              {statusIcon(k)} {statusLabel(lang, k)}
            </span>
            <span className="text-muted">{c.levels[k]}</span>
          </li>
        ))}
      </ul>

      <H>{c.trendTitle}</H>
      <p className="mt-2 text-muted">{c.trend}</p>
      <H>{c.staleTitle}</H>
      <p className="mt-2 text-muted">{c.stale}</p>
      <H>{c.approxTitle}</H>
      <p className="mt-2 text-muted">{c.approx}</p>
      <H>{c.privacyTitle}</H>
      <p className="mt-2 text-muted">{c.privacy}</p>
      <H>{c.creditTitle}</H>
      <p className="mt-2 text-muted">{c.credit}</p>
    </article>
  );
}
