import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sound & Cloud club",
    short_name: "Sound&Cloud",
    description: "Pick songs from your phone, sing together.",
    start_url: "/home",
    display: "standalone",
    orientation: "portrait",
    background_color: "#272c94",
    theme_color: "#272c94",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
