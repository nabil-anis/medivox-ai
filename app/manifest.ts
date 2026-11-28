import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MediVox AI",
    short_name: "MediVox",
    description: "Private, bilingual health screening: medicine label checks and on-device voice screening. Educational tool, not medical advice.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF9F5",
    theme_color: "#D97757",
    lang: "en",
    dir: "auto",
    categories: ["health", "medical", "education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Medicine Checker", url: "/medicines", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Voice Screening", url: "/voice", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
