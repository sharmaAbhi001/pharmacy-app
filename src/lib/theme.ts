// A shop picks one main colour and one button colour. Every other shade is worked
// out here, and made darker where needed, so the text stays easy to read on any colour.
export const DEFAULT_COLOR = "#0a5c43";
export const DEFAULT_ACCENT = "#f2b632";
export const isColor = (text: string) => /^#[0-9a-f]{6}$/i.test(text);

export const PRESETS = [
  { name: "Green", color: DEFAULT_COLOR, accent: DEFAULT_ACCENT },
  { name: "Blue", color: "#0b4f8a", accent: "#ffc145" },
  { name: "Teal", color: "#0b5d66", accent: "#ffb38a" },
  { name: "Purple", color: "#4b2e83", accent: "#ffd166" },
  { name: "Maroon", color: "#7a1f3d", accent: "#f4c27a" },
  { name: "Navy", color: "#1f2f56", accent: "#8fd3c8" },
] as const;

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: Rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const mix = (a: Rgb, b: Rgb, part: number) => a.map((v, i) => v + (b[i] - v) * part) as Rgb;

function brightness(rgb: Rgb) {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const [low, high] = [brightness(toRgb(a)), brightness(toRgb(b))].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
// Darkens a colour until it can be read on white, or white on it.
function darkUntil(rgb: Rgb, ratio: number): Rgb {
  let result = rgb;
  for (let i = 0; i < 60 && contrast(toHex(result), "#ffffff") < ratio; i++) result = mix(result, BLACK, 0.05);
  return result;
}

export function themeOf(color: string, accent: string): Record<string, string> {
  const main = darkUntil(toRgb(isColor(color) ? color : DEFAULT_COLOR), 5.5);
  const button = toRgb(isColor(accent) ? accent : DEFAULT_ACCENT);
  const ink = darkUntil(mix(main, BLACK, 0.45), 12);
  const onButton = contrast(toHex(button), toHex(ink)) >= 4.5 ? ink : contrast(toHex(button), "#ffffff") >= 4.5 ? WHITE : BLACK;
  return {
    "--color-leaf": toHex(main),
    "--color-leaf-dark": toHex(mix(main, BLACK, 0.32)),
    "--color-leaf-soft": toHex(mix(main, WHITE, 0.84)),
    "--color-mist": toHex(mix(main, WHITE, 0.94)),
    "--color-tile": toHex(mix(main, WHITE, 0.88)),
    "--color-line": toHex(mix(main, WHITE, 0.8)),
    "--color-edge": toHex(darkUntil(mix(main, WHITE, 0.48), 3)),
    "--color-ink": toHex(ink),
    "--color-muted": toHex(darkUntil(mix(ink, WHITE, 0.3), 6)),
    "--color-accent": toHex(button),
    "--color-on-accent": toHex(onButton),
  };
}
