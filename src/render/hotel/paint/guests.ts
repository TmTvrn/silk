/** The guests, as they are now. She put every one of them to bed, and you can still tell who some of them were. */
import type { Pad, Pts } from "./pad.ts";
import { SILK } from "./pigments.ts";

export type Guest = "nobody" | "beetle" | "cricket" | "moth" | "snail" | "pair" | "old" | "gone";
/** In the order you are likely to meet them. */
export const GUESTS: readonly Guest[] = ["nobody", "beetle", "nobody", "cricket", "moth", "old", "snail", "pair", "gone"];

/** Bands across a shape, drawn tight. */
function bind(p: Pad, x: number, y: number, rx: number, ry: number, a: number, n = 3): void {
  for (let i = -n; i <= n; i++) {
    const w = Math.sqrt(Math.max(0, 1 - (i / (n + 0.8)) ** 2)) * rx;
    const v = y + (i / (n + 0.8)) * ry * 0.95;
    p.line([[x - w, v + ry * 0.05], [x + w * 0.2, v + ry * 0.02], [x + w, v - ry * 0.12]], ry * 0.05, { h: 0.4, a: a * 0.62 }, 0.8);
    p.line([[x - w, v + ry * 0.1], [x + w, v - ry * 0.07]], ry * 0.028, { h: 1, a: Math.min(1, a * 1.3) }, 0.6);
  }
}

/** A wrapped shape about `r` from its middle to its foot. `a` is how pale the silk still is. */
export function parcel(p: Pad, x: number, y: number, r: number, a = 0.6, who: Guest = "nobody"): void {
  const body = { h: 0.6, a, e: 0, t: SILK };
  const lit = { h: 0.85, a: Math.min(1, a * 1.2) };
  const lump = (dx: number, dy: number, rx: number, ry: number, turn = 0): void => {
    p.oval(x + dx * r, y + dy * r, rx * r, ry * r, body, 1, turn);
    p.oval(x + (dx - rx * 0.22) * r, y + (dy - ry * 0.12) * r, rx * 0.6 * r, ry * 0.7 * r, lit, 0.6, turn);
  };
  const limb = (pts: Pts, w: number): void => {
    const at = pts.map(([u, v]) => [x + u * r, y + v * r] as const);
    p.line(at, w * r, body);
    p.line(at.map(([u, v]) => [u - w * r * 0.16, v - w * r * 0.14] as const), w * r * 0.4, lit, 0.6);
  };
  if (who === "gone") {
    // Split down the front, and nobody in it.
    p.oval(x, y, r * 0.56, r, { h: 0.5, a: a * 0.72, e: 0, t: SILK });
    bind(p, x, y, r * 0.56, r, a * 0.7, 2);
    p.oval(x + r * 0.06, y + r * 0.12, r * 0.22, r * 0.66, { h: 0.04, a: 0.03, e: 0 }, 1, 0.08);
    for (const s of [-1, 1]) for (const v of [-0.3, 0.1, 0.5]) p.line([[x + s * r * 0.2, y + v * r], [x + s * r * 0.62, y + (v + 0.2) * r]], r * 0.05, { h: 1, a: a }, 0.8);
    return;
  }
  if (who === "old") {
    // Fallen in on itself, years ago.
    lump(0, -0.1, 0.36, 0.86, 0.06);
    p.oval(x + r * 0.12, y, r * 0.16, r * 0.5, { h: 0.25, a: a * 0.5 }, 0.7, 0.1);
    bind(p, x, y - r * 0.1, r * 0.36, r * 0.86, a * 0.8, 3);
    p.line([[x - r * 0.1, y + r * 0.7], [x + r * 0.1, y + r * 1.2], [x - r * 0.06, y + r * 1.5]], r * 0.04, { h: 1, a }, 0.7);
    return;
  }
  if (who === "pair") {
    lump(-0.3, -0.04, 0.5, 0.92, 0.1);
    lump(0.32, 0.08, 0.46, 0.88, -0.14);
    // One arm round the other. She left it.
    limb([[-0.7, 0], [-0.1, -0.16], [0.56, -0.04]], 0.2);
    bind(p, x, y, r * 0.82, r * 0.94, a);
    return;
  }
  if (who === "beetle") {
    limb([[0.02, -0.7], [0.1, -1.18], [0.42, -1.44]], 0.24);
    limb([[-0.12, -0.72], [-0.2, -1.02], [-0.06, -1.2]], 0.14);
    lump(0, 0.04, 0.74, 0.96);
  } else if (who === "cricket") {
    for (const s of [-1, 1]) limb([[s * 0.3, 0.5], [s * 0.86, -0.72], [s * 0.7, 0.84]], 0.17);
    lump(0, 0, 0.48, 1);
  } else if (who === "moth") {
    lump(0.3, 0.16, 0.62, 0.84, -0.3);
    for (const v of [-0.3, 0, 0.3]) limb([[0.2, v], [0.96, v + 0.3]], 0.07);
    lump(-0.1, 0, 0.46, 1);
  } else if (who === "snail") {
    lump(0.24, 0.12, 0.76, 0.74);
    for (const k of [0.52, 0.32, 0.14]) p.hoop(x + r * 0.3, y + r * 0.14, r * k, r * k, r * 0.07, { h: 0.36, a: a * 0.66 }, 0.8);
    lump(-0.42, 0.26, 0.34, 0.66);
  } else lump(0, 0, 0.62, 1);
  bind(p, x, y, r * 0.64, r, a);
}
