import { otterPath, palette } from "./brand";

export const size = { width: 40, height: 40 };
export const contentType = "image/svg+xml";

export default function Icon() {
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 40 40">
      <rect width="40" height="40" rx="10" fill="${palette.canvas}"/>
      <path d="${otterPath}" fill="none" stroke="${palette.accent}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
    { headers: { "Content-Type": contentType } },
  );
}
