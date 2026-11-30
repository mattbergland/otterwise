import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import type { CSSProperties } from "react";
import { otterPath, palette, paletteVariables } from "./brand";
import { GameStore } from "./components/store";
import "./globals.css";

const sans = localFont({ src: "../public/fonts/space-grotesk.woff2", variable: "--font-sans", weight: "300 700" });
const mono = localFont({ src: "../public/fonts/space-mono.woff2", variable: "--font-mono", weight: "400" });
const emoji = localFont({ src: "../public/fonts/otter-emoji.woff2", variable: "--font-emoji", weight: "400", adjustFontFallback: false });

const title = "Otterwise — The daily tech guessing game";
const description = "Guess ten Wikipedia articles from their categories. A daily puzzle about software, AI, math, and the history of tech.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://otterwise-seven.vercel.app"),
  title: { default: title, template: "%s · Otterwise" },
  description,
  applicationName: "Otterwise",
  openGraph: { title, description, siteName: "Otterwise", type: "website" },
};
export const viewport: Viewport = { themeColor: palette.canvas };

function OtterMark() {
  return (
    <svg className="otter-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d={otterPath} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${emoji.variable}`} style={paletteVariables as CSSProperties}>
      <body>
        <a className="skip-link" href="#content">Skip to content</a>
        <header className="site-header">
          <div className="shell header-inner">
            <Link href="/" className="brand" aria-label="Otterwise home">
              <OtterMark /><span>otter<span>wise</span><i>.</i><small>THE DAILY TECH QUIZ</small></span>
            </Link>
            <nav aria-label="Main navigation">
              <Link href="/game/today">Play</Link><Link href="/archive">Archive</Link><Link href="/stats">Stats</Link>
              <Link href="/help">Help</Link><Link href="/settings">Settings</Link>
            </nav>
          </div>
        </header>
        <GameStore>{children}</GameStore>
        <footer className="site-footer shell">
          <span>Made for the terminally curious.</span>
          <a href="https://devin.ai" target="_blank" rel="noreferrer">Built with <strong>Devin</strong> ↗</a>
        </footer>
      </body>
    </html>
  );
}
