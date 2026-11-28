import type { CSSProperties, ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces, Lora, Manrope, Nunito, Playfair_Display, Poppins, Space_Grotesk } from "next/font/google";
import { getStoreSettings } from "@/lib/store";
import "./globals.css";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
// Font pilihan tema toko. preload:false = file font hanya diunduh kalau memang dipakai halaman itu.
const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-dmsans",
});
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-spacegrotesk",
});
const nunito = Nunito({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-nunito",
});
const poppins = Poppins({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
});
const playfair = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-playfair",
});
const lora = Lora({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-lora",
});
const fontVars = [fraunces, manrope, dmSans, spaceGrotesk, nunito, poppins, playfair, lora].map((f) => f.variable).join(" ");

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreSettings();
  return {
    title: { default: store.name, template: `%s | ${store.name}` },
    description: store.tagline ?? `Pesan di ${store.name} lewat Q-Order`,
    appleWebApp: { capable: true, title: store.name, statusBarStyle: "default" },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const store = await getStoreSettings();
  return (
    <html lang="id" className={fontVars} style={{ "--store-brand": store.primary_color } as CSSProperties}>
      <head>
        <meta name="theme-color" content={store.primary_color} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
