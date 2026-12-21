import type { Metadata, Viewport } from "next";
import "@fontsource/anonymous-pro/400.css";
import "@fontsource/anonymous-pro/700.css";
import "@fontsource/ibm-plex-mono/vietnamese-400.css";
import "@fontsource/ibm-plex-mono/vietnamese-700.css";
import "@fontsource/poor-story/400.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-400-italic.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-700-italic.css";
import "@fontsource/inter/vietnamese-400.css";
import "@fontsource/inter/vietnamese-400-italic.css";
import "@fontsource/inter/vietnamese-500.css";
import "@fontsource/inter/vietnamese-700.css";
import "@fontsource/inter/vietnamese-700-italic.css";
import "./tokens.css";
import "./globals.css";
import { PartyProvider } from "@/lib/store";
import { NoZoom } from "@/components/NoZoom";
import { ThemeColor } from "@/components/ThemeColor";

export const metadata: Metadata = {
  title: "Sound & Cloud club",
  description: "Pick songs from your phone, sing together.",
  appleWebApp: { capable: true, title: "Sound&Cloud", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], shortcut: "/icon.svg", apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#272c94",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <NoZoom />
        <ThemeColor />
        <PartyProvider>{children}</PartyProvider>
      </body>
    </html>
  );
}
