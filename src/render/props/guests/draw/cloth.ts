/** What is on the loom: a patterned band that comes across from one wall behind its reed, and can be cut when there is enough of it. */
import { clamp01, lerp, wrap } from "../../../../shared/math.ts";
import type { Cloth } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { BONE, PALE, RED } from "../../../palette.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";
import { cutAt, HEM, shineCut, TOP } from "./cutting.ts";
import { drawFolds } from "./sheet.ts";

export const INDIGO: Rgb = [0.13, 0.17, 0.34];
export const CREAM: Rgb = [0.78, 0.7, 0.56];
export const PLUM: Rgb = [0.34, 0.12, 0.24];
export const OCHRE: Rgb = [0.55, 0.36, 0.14];
const WARP: Rgb = [0.36, 0.35, 0.36];
const WOOD: Rgb = [0.24, 0.1, 0.05];
/** One repeat of the pattern, in units of the shaft. */
const REPEAT = 2.4;

/** What colour each stitch is: diamonds in a row with an eye in every one, and a border of teeth. */
export function pattern(x: number, v: number): Rgb {
  if (v < 0.08 || v > 0.92) return INDIGO;
  if (v < 0.18 || v > 0.82) return wrap(x, 0.8) < 0.4 ? CREAM : INDIGO;
  const d = Math.abs(wrap(x, REPEAT) - REPEAT / 2) / (REPEAT / 2) + Math.abs(v - 0.5) * 2.6;
  return d < 0.24 ? INDIGO : d < 0.46 ? CREAM : d < 0.68 ? OCHRE : d < 0.9 ? PLUM : d < 1.06 ? CREAM : INDIGO;
}

/** Which way it is going, and where it has got to. */
export const edgeOf = (g: Cloth): number => (g.side < 0 ? g.x1 : g.x0);

/** The shuttle goes up and down the edge: -1 to 1, and quickest in the middle. */
export const throwOf = (m: GuestMind): number => Math.sin(m.clock * 15);

export function drawCloth(s: ShapeBatch, g: Cloth, m: GuestMind, now: Senses): void {
  if (m.left > 0) {
    drawFolds(s, g.x0, g.x1, g.y, cutAt(g, m, now), 1, m, now, (i) => (i % 4 ? PLUM : OCHRE), CREAM);
    return;
  }
  const edge = edgeOf(g);
  for (let i = 0; i < 9; i++) {
    const y = g.y + lerp(HEM, TOP, i / 8) * 0.92;
    s.line(-10, y, 10, y, 0.022, 0.022, WARP, 0.8);
  }
  const n = Math.ceil((g.x1 - g.x0) / 0.4);
  for (let i = 0; i < n; i++) {
    const x = g.side < 0 ? g.x0 + 0.4 * (i + 0.5) : g.x1 - 0.4 * (i + 0.5);
    if (Math.abs(x - g.side * 10) > g.x1 - g.x0) continue;
    for (let j = 0; j < 7; j++) {
      const v = (j + 0.5) / 7;
      const y = g.y + lerp(TOP, HEM, v);
      s.tube(x - 0.2, y, x + 0.2, y, 0.18, 0.18, pattern(x, v), 0.3, 0.05);
    }
  }
  for (const side of [-1, 1]) s.limb(side * 10.3, g.y - 1.5, side * 10.3, g.y + 1.5, 0.28, 0.28, WOOD, 1, 0.5);
  if (!g.started || g.woven >= 1) return;
  s.limb(edge, g.y - 1.45, edge, g.y + 1.45, 0.16, 0.16, WOOD, 1.2, 0.5);
  const y = g.y + throwOf(m) * 1.05;
  s.limb(edge - g.side * 0.35, y - 0.4, edge - g.side * 0.35, y + 0.4, 0.16, 0.16, OCHRE, 1, 0.6);
}

/** Red while it is closing on you: that edge is where there will be no way through. */
export function shineCloth(s: ShapeBatch, g: Cloth, m: GuestMind, now: Senses): void {
  shineCut(s, g, m, now);
  if (!g.started || m.left > 0) return;
  const x = edgeOf(g);
  const k = g.woven < 1 ? 1 : 1 - clamp01(m.since.acts * 3);
  const y = g.y + throwOf(m) * 1.05;
  s.glowLine(x, g.y + HEM, x, g.y + TOP, 0.5, 0.5, RED, 0.17 * k);
  s.line(x, g.y + HEM, x, g.y + TOP, 0.03, 0.03, PALE, 0.3 * k, 0.6);
  s.glow(x - g.side * 0.7, y, 0.7, BONE, 0.16 * k);
}
