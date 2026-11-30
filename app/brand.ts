export const palette = {
  canvas: "#0d1424",
  panel: "#141f35",
  surface: "#1b2b47",
  ink: "#edf3ff",
  muted: "#b0bfda",
  dim: "#92a5c8",
  border: "#354969",
  accent: "#83aaff",
  success: "#8ee6ff",
  warning: "#f0cf85",
  danger: "#ff9f9d",
} as const;

export const paletteVariables = Object.fromEntries(
  Object.entries(palette).map(([name, color]) => [`--${name}`, color]),
);

export const otterPath = "M8 16a4.4 4.4 0 0 1 5.1-6.4 14 14 0 0 1 13.8 0A4.4 4.4 0 0 1 32 16c2 2.1 3 4.7 3 7.3C35 29.9 28.2 33 20 33S5 29.9 5 23.3c0-2.6 1-5.2 3-7.3Zm1 6 3 1m-3 3 3-1m19-3-3 1m3 3-3-1M15 18h.1m9.8 0h.1m-8 3.5c0-1.4 6-1.4 6 0 0 1-2 2.8-3 2.8s-3-1.8-3-2.8Zm3 2.8c0 2.3-1.7 3.2-3.5 2.3m3.5-2.3c0 2.3 1.7 3.2 3.5 2.3";
