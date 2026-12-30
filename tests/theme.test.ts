import { expect, it } from "vitest";
import { contrast, PRESETS, themeOf } from "@/lib/theme";

it("keeps text readable on any colour a shop picks", () => {
  const odd = ["#ffffff", "#000000", "#ffff00", "#ff0000", "#00ff00", "#87ceeb", "#808080", "not a colour"];
  const pairs = [...PRESETS.map((p) => [p.color, p.accent]), ...odd.flatMap((c) => odd.map((a) => [c, a]))];
  for (const [color, accent] of pairs) {
    const t = themeOf(color, accent);
    const name = `${color} ${accent}`;
    expect(contrast(t["--color-leaf"], "#ffffff"), name).toBeGreaterThanOrEqual(5);
    expect(contrast(t["--color-leaf"], t["--color-mist"]), name).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t["--color-leaf"], t["--color-leaf-soft"]), name).toBeGreaterThanOrEqual(3.5);
    expect(contrast(t["--color-muted"], t["--color-tile"]), name).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t["--color-accent"], t["--color-on-accent"]), name).toBeGreaterThanOrEqual(4.5);
  }
});
