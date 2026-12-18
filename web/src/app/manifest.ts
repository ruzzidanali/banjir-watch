import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Banjir Watch",
    short_name: "Banjir Watch",
    description: "Paras air sungai terkini di seluruh Malaysia. Live river levels across Malaysia.",
    start_url: "/",
    display: "standalone",
    background_color: "#08121a",
    theme_color: "#08121a",
    lang: "ms",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
