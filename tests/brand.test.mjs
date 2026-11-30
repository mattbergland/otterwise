import assert from "node:assert/strict";
import { test } from "node:test";
import { palette, paletteVariables } from "../app/brand.ts";

function luminance(hex) {
  return hex.slice(1).match(/../g).reduce((sum, part, index) => {
    const channel = parseInt(part, 16) / 255;
    const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
}

function contrast(a, b) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

test("brand and outcome text contrast with their background surfaces", () => {
  for (const name of ["ink", "muted", "dim", "accent", "success", "warning", "danger"]) {
    assert.equal(paletteVariables[`--${name}`], palette[name]);
    assert.ok(contrast(palette[name], palette.surface) >= 4.5, `${name} on surface`);
  }
  assert.ok(contrast(palette.canvas, palette.accent) >= 4.5, "primary control label");
  assert.equal(new Set([palette.accent, palette.success, palette.warning, palette.danger]).size, 4);
});
