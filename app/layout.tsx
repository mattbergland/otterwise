import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { GameStore } from "./components/store";
import "./globals.css";

const sans = localFont({ src: "../public/fonts/space-grotesk.woff2", variable: "--font-sans", weight: "300 700" });
const mono = localFont({ src: "../public/fonts/space-mono.woff2", variable: "--font-mono", weight: "400" });
const emoji = localFont({ src: "../public/fonts/otter-emoji.woff2", variable: "--font-emoji", weight: "400", adjustFontFallback: false });

export const metadata: Metadata = {
  title: { default: "Otterwise — The daily tech guessing game", template: "%s · Otterwise" },
  description: "Guess ten Wikipedia articles from their categories. A daily puzzle about software, AI, math, and the history of tech.",
  applicationName: "Otterwise",
};
export const viewport: Viewport = { themeColor: "#111512" };

function OtterMark() {
  return (
    <svg className="otter-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M8 16a4.4 4.4 0 0 1 5.1-6.4 14 14 0 0 1 13.8 0A4.4 4.4 0 0 1 32 16c2 2.1 3 4.7 3 7.3C35 29.9 28.2 33 20 33S5 29.9 5 23.3c0-2.6 1-5.2 3-7.3Zm1 6 3 1m-3 3 3-1m19-3-3 1m3 3-3-1M15 18h.1m9.8 0h.1m-8 3.5c0-1.4 6-1.4 6 0 0 1-2 2.8-3 2.8s-3-1.8-3-2.8Zm3 2.8c0 2.3-1.7 3.2-3.5 2.3m3.5-2.3c0 2.3 1.7 3.2 3.5 2.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${emoji.variable}`}>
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
