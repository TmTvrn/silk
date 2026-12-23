/** Barbed thread, run out from the wall as she passes. The gap in it is the way through. */
import { retain } from "../../../shared/lists.ts";
import { clamp01, ease, lerp, wrap } from "../../../shared/math.ts";
import { WEB } from "../../../sim/tuning.ts";
import type { Barrier } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, INK, PALE, RED } from "../../palette.ts";
import { WALL, quirk } from "./ironwork.ts";
import type { Rigging } from "./rigging.ts";

const LINKS = 9;
const STRANDS = [-1, 0, 1] as const;

export function drawWeb(s: ShapeBatch, n: Barrier, m: Rigging): void {
  const k = Math.min(1, n.age / WEB.SET_TIME);
  const side = n.x0 <= -WALL + 0.01 ? -1 : 1;
  const from = side * WALL;
  const free = side < 0 ? n.x1 : n.x0;
  const to = from + (free - from) * k;
  const span = Math.abs(to - from);
  const X = (u: number): number => from + (to - from) * u;
  // It sags with its own weight, and rings when it is touched.
  const Y = (u: number, l: number): number =>
    n.y + l * 0.3 * (1 - u * 0.4) - Math.sin(u * Math.PI) * (0.14 + 0.012 * span) +
    Math.sin(m.clock * 34 + l) * 0.075 * m.hum * Math.sin(u * 9.42) * Math.sin(u * Math.PI);
  s.glowLine(from, n.y, to, n.y, 0.7, 0.7, RED, 0.07 * k);

  // Laced from strand to strand, like something she would wear.
  for (let i = 0; i < LINKS; i++) {
    const u0 = i / LINKS;
    const u1 = (i + 1) / LINKS;
    const o = i % 2 ? 1 : -1;
    s.line(X(u0), Y(u0, o), X((u0 + u1) / 2), Y((u0 + u1) / 2, 0), 0.02, 0.02, BONE, 0.55 * k, 0.1);
    s.line(X((u0 + u1) / 2), Y((u0 + u1) / 2, 0), X(u1), Y(u1, -o), 0.02, 0.02, BONE, 0.55 * k, 0.1);
    for (const l of STRANDS) s.line(X(u0), Y(u0, l), X(u1), Y(u1, l), l ? 0.042 : 0.055, l ? 0.042 : 0.055, BONE, 0.95, 0.12);
  }
  // The light gets along it now and then.
  const g = wrap(m.clock * 0.5 + n.id * 0.37, 1.7);
  if (g < 0.96) for (const l of STRANDS) s.line(X(g), Y(g, l), X(g + 0.04), Y(g + 0.04, l), 0.045, 0.045, PALE, 0.8, 0.9);

  drawBarbs(s, n, k, Math.round(span / 0.72), X, Y);
  if (k < 1) {
    // The end of the thread, on its way.
    s.glow(to, n.y, 0.9, PALE, 0.5);
    return;
  }
  // A post at the edge of it, tied off up and down the shaft: the gap has two sides.
  const tug = Math.sin(m.clock * 31) * 0.08 * m.hum;
  for (const [h, a] of [[7, 0.8], [-5, 0.7]] as const) {
    s.line(free, n.y, free + side * 0.25 + tug, n.y + h * 0.5, 0.04, 0.032, BONE, a, 0.1);
    s.line(free + side * 0.25 + tug, n.y + h * 0.5, free + side * 0.5, n.y + h, 0.032, 0.02, BONE, a, 0.1, 0);
  }
  s.wound(free, n.y - 0.36, free, n.y + 0.36, 0.1, 0.1, BONE, 0.8, n.id, 0.12, 9);
}

function drawBarbs(s: ShapeBatch, n: Barrier, k: number, c: number, X: (u: number) => number, Y: (u: number, l: number) => number): void {
  for (let i = 0; i < c; i++) {
    const u = (i + 0.6) / Math.max(1, c);
    const x = X(u);
    const y = Y(u, ((i * 2) % 3) - 1);
    const a = quirk(n.id, i) * 3.14;
    for (let j = 0; j < 4; j++) {
      const l = 0.4 * k;
      s.line(x, y, x + Math.cos(a + j * 1.5708) * l, y + Math.sin(a + j * 1.5708) * l, 0.055, 0.008, RED, 1, 0.35);
    }
    s.ball(x, y, 0.07, INK, 1, 0.6);
    s.glow(x, y, 0.42, RED, 0.38 * k);
  }
}

interface Half {
  /** Where it is still held, and where it was cut. */
  hold: number;
  cut: number;
  y: number;
  age: number;
  /** Held by the wall, or only by the lines at the gap, which will not do it for long. */
  wall: boolean;
}

/** What you leave of one when you go through it: every strand runs home to whatever still has it. */
export class TornWebs {
  private items: Half[] = [];

  tear(m: Rigging, x: number): void {
    const wall = m.x0 <= -WALL + 0.01 ? -WALL : WALL;
    const free = wall < 0 ? m.x1 : m.x0;
    this.items.push({ hold: wall, cut: x, y: m.y, age: 0, wall: true }, { hold: free, cut: x, y: m.y, age: 0, wall: false });
  }
  clear(): void {
    this.items.length = 0;
  }
  update(dt: number, scrollSpeed: number): void {
    for (const h of this.items) {
      h.age += dt;
      h.y -= scrollSpeed * dt;
    }
    retain(this.items, (h) => h.age < 1.5);
  }

  draw(s: ShapeBatch): void {
    for (const h of this.items) {
      const fall = h.wall ? 0 : 9 * h.age * h.age;
      for (const l of STRANDS) {
        // One after another, not all at once.
        const t = Math.max(0, h.age - (l + 1) * 0.045);
        const home = ease(t * 3.4);
        const left = lerp(h.cut - h.hold, Math.sign(h.cut - h.hold) * (0.9 + l * 0.2), home);
        const drop = home * (1.3 + 0.3 * l) + Math.sin(t * 9) * 0.3 * home * Math.exp(-t * 2);
        const wave = Math.sin(home * Math.PI) * 0.55;
        let px = h.hold;
        let py = h.y + l * 0.25 - fall;
        for (let i = 1; i <= 6; i++) {
          const u = i / 6;
          const x = h.hold + left * u * (1 - 0.35 * home * u);
          const y = h.y + l * 0.25 * (1 - u * 0.5) - drop * u * u + Math.sin(u * 8 - t * 30 + l) * wave * u - fall;
          s.line(px, py, x, y, 0.045, 0.036, BONE, 0.95 * (1 - clamp01((h.age - 0.8) / 0.7)), 0.12);
          px = x;
          py = y;
        }
      }
    }
  }
}
