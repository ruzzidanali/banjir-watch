import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import HealthBanner from "@/components/HealthBanner";
import RegisterSW from "@/components/RegisterSW";
import { getLang } from "@/lib/cookies";
import { health, type Health } from "@/lib/db";
import { t } from "@/lib/i18n";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-sans-face", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-mono-face", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Banjir Watch: Paras air sungai terkini", template: "%s · Banjir Watch" },
  description:
    "Paras air sungai terkini daripada stesen JPS di seluruh Malaysia. Live river levels from JPS stations across Malaysia, updated every 15 minutes.",
  applicationName: "Banjir Watch",
  appleWebApp: { capable: true, title: "Banjir Watch", statusBarStyle: "black-translucent" },
  openGraph: { type: "website", siteName: "Banjir Watch", locale: "ms_MY" },
};

export const viewport: Viewport = { themeColor: "#08121a", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  let h: Health | null = null;
  try {
    h = await health();
  } catch (e) {
    console.error(e);
  }

  return (
    <html lang={lang === "en" ? "en" : "ms"} className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className="antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-deep focus:px-3 focus:py-2">
          {t(lang, "skipToContent")}
        </a>
        <Header lang={lang} />
        <HealthBanner lang={lang} health={h} />
        <main id="main" className="mx-auto max-w-3xl px-4 pt-6">
          {children}
        </main>
        <Footer lang={lang} newest={h?.newest_reading ?? null} />
        <BottomNav lang={lang} />
        <RegisterSW />
      </body>
    </html>
  );
}
