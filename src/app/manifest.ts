import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SOAKED",
    short_name: "SOAKED",
    description: "מלחמת מים לכל השכבה",
    start_url: "/games",
    scope: "/",
    display: "standalone",
    background_color: "#0b0f13",
    theme_color: "#0b0f13",
    lang: "he",
    dir: "rtl",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
