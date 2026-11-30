import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { otterPath, palette } from "./brand";

export const alt = "Otterwise — The daily tech quiz";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const mono = readFile(join(process.cwd(), "node_modules/@fontsource/space-mono/files/space-mono-latin-400-normal.woff"));

export default async function OpenGraphImage() {
  return new ImageResponse(
    <div style={{
      display: "flex", width: "100%", height: "100%", padding: 48,
      background: palette.canvas, color: palette.ink, fontFamily: "Space Mono",
    }}>
      <div style={{
        display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", padding: 62,
        background: palette.panel, border: `2px solid ${palette.border}`, borderRadius: 26,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22, color: palette.accent, fontSize: 22, letterSpacing: 4 }}>
          <svg width="72" height="72" viewBox="0 0 40 40" fill="none">
            <rect width="40" height="40" rx="9" fill={palette.surface} />
            <path d={otterPath} stroke={palette.accent} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          THE DAILY TECH QUIZ
        </div>
        <div style={{ display: "flex", fontSize: 105, letterSpacing: -8, lineHeight: 1.25 }}>
          otter<span style={{ color: palette.muted }}>wise</span><span style={{ color: palette.accent }}>.</span>
        </div>
        <div style={{ display: "flex", color: palette.muted, fontSize: 28, marginTop: 16 }}>
          Guess ten Wikipedia articles from their categories.
        </div>
      </div>
    </div>,
    { ...size, fonts: [{ name: "Space Mono", data: await mono, weight: 400 }] },
  );
}
