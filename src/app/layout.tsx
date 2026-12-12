import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Archivo, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SITE_URL, isDemoMode } from "@/lib/config";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"], display: "swap" });
const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-face", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "OFF-CUT — Make more. Waste less.", template: "%s · OFF-CUT" },
  description:
    "OFF-CUT is a campus exchange for leftover design-studio materials. Find foam board, card, acrylic, wood and fabric that other students no longer need — reserve it and collect it from the OFF-CUT Station.",
  openGraph: { title: "OFF-CUT — Make more. Waste less.", description: "A campus exchange for leftover studio materials.", type: "website" },
};

export const viewport: Viewport = { themeColor: "#f2eee5", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB" className={`${archivo.variable} ${instrument.variable} ${mono.variable}`}>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {isDemoMode && (
          <div className="demo-strip" role="note">
            <strong>Demo mode.</strong> No database is connected: listings, people and the station are sample data stored on
            this server and may reset. <Link href="/sign-in">Try a demo account</Link>.
          </div>
        )}
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
