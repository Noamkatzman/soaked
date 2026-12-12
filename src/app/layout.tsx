import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Geist, Geist_Mono, Heebo, Karantina } from "next/font/google";
import { LangSync } from "@/i18n/ui";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const heebo = Heebo({ variable: "--font-he", subsets: ["hebrew", "latin"] });
const heDisplay = Karantina({ variable: "--font-he-display", subsets: ["hebrew", "latin"], weight: ["700"] });
const display = Big_Shoulders({ variable: "--font-display", subsets: ["latin"], weight: ["800", "900"], adjustFontFallback: false });

export const metadata: Metadata = {
  title: "SOAKED: מלחמת מים לכל השכבה",
  description: "מלחמת מים לכל השכבה. מטרות סודיות, סרטוני הוכחה, טיהורים ופרס על הראש.",
  appleWebApp: { capable: true, title: "SOAKED", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0b0f13",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className={`${geistSans.variable} ${geistMono.variable} ${display.variable} ${heebo.variable} ${heDisplay.variable} h-full antialiased`}>
      <body className="min-h-full"><LangSync />{children}</body>
    </html>
  );
}
