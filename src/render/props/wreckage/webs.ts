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

/** How one of them hangs at this moment: along it `u` goes from the wall to its free end, and `l` is which strand. */
export interface Hung {
  /** How much of it is out. */
  k: number;
  side: number;
  from: number;
  to: number;
  free: number;
  /** How far the post at the edge of the gap is being pulled about. */
  tug: number;
  X: (u: number) => number;
  Y: (u: number, l: number) => number;
}
export function hang(n: Barrier, m: Rigging): Hung {
  const k = Math.min(1, n.age / WEB.SET_TIME);
  const side = n.x0 <= -WALL + 0.01 ? -1 : 1;
  const from = side * WALL;
  const free = side < 0 ? n.x1 : n.x0;
  const to = from + (free - from) * k;
  const span = Math.abs(to - from);
  return {
    k, side, from, to, free, tug: Math.sin(m.clock * 31) * 0.08 * m.hum,
    X: (u) => from + (to - from) * u,
    // It sags with its own weight, and rings when it is touched.
    Y: (u, l) =>
      n.y + l * 0.3 * (1 - u * 0.4) - Math.sin(u * Math.PI) * (0.14 + 0.012 * span) +
      Math.sin(m.clock * 34 + l) * 0.075 * m.hum * Math.sin(u * 9.42) * Math.sin(u * Math.PI)
  };
}
/** Laced from strand to strand, like something she would wear. `l` is where it is among the strands at each end. */
export function lace({ X, Y }: Hung, each: (x0: number, y0: number, x1: number, y1: number) => void): void {
  for (let i = 0; i < LINKS; i++) {
    const u0 = i / LINKS;
    const u1 = (i + 1) / LINKS;
    const mid = (u0 + u1) / 2;
    const o = i % 2 ? 1 : -1;
    each(X(u0), Y(u0, o), X(mid), Y(mid, 0));
    each(X(mid), Y(mid, 0), X(u1), Y(u1, -o));
  }
}
export function strands({ X, Y }: Hung, each: (x0: number, y0: number, x1: number, y1: number, l: number) => void): void {
  for (let i = 0; i < LINKS; i++) for (const l of STRANDS) each(X(i / LINKS), Y(i / LINKS, l), X((i + 1) / LINKS), Y((i + 1) / LINKS, l), l);
}
/** The knots of thorns in it, four to a knot. */
export function barbs(n: Barrier, { from, to, X, Y }: Hung, each: (x: number, y: number, a: number) => void): void {
  const c = Math.round(Math.abs(to - from) / 0.72);
  for (let i = 0; i < c; i++) {
    const u = (i + 0.6) / Math.max(1, c);
    each(X(u), Y(u, ((i * 2) % 3) - 1), quirk(n.id, i) * 3.14);
  }
}
/** The post at the edge of it is tied off up and down the shaft: the gap has two sides. */
export function stays(n: Barrier, { free, side, tug }: Hung, each: (x0: number, y0: number, x1: number, y1: number, h: number) => void): void {
  for (const h of [7, -5]) {
    each(free, n.y, free + side * 0.25 + tug, n.y + h * 0.5, h);
    each(free + side * 0.25 + tug, n.y + h * 0.5, free + side * 0.5, n.y + h, h);
  }
}
/** How long the thorns of a web are. */
export const BARB = 0.4;

export function drawWeb(s: ShapeBatch, n: Barrier, m: Rigging): void {
  const web = hang(n, m);
  const { free, k } = web;
  drawHeat(s, n, web);
  lace(web, (x0, y0, x1, y1) => {
    s.line(x0, y0, x1, y1, 0.02, 0.02, BONE, 0.55 * k, 0.1);
  });
  strands(web, (x0, y0, x1, y1, l) => {
    s.line(x0, y0, x1, y1, l ? 0.042 : 0.055, l ? 0.042 : 0.055, BONE, 0.95, 0.12);
  });
  drawGleam(s, n, m, web);
  barbs(n, web, (x, y, a) => {
    for (let j = 0; j < 4; j++) s.line(x, y, x + Math.cos(a + j * 1.5708) * BARB * k, y + Math.sin(a + j * 1.5708) * BARB * k, 0.055, 0.008, RED, 1, 0.35);
    s.ball(x, y, 0.07, INK, 1, 0.6);
    s.glow(x, y, 0.42, RED, 0.38 * k);
  });
  if (k < 1) return;
  stays(n, web, (x0, y0, x1, y1, h) => {
    const last = Math.abs(y1 - n.y) > Math.abs(h) * 0.9;
    s.line(x0, y0, x1, y1, last ? 0.032 : 0.04, last ? 0.02 : 0.032, BONE, h > 0 ? 0.8 : 0.7, 0.1, last ? 0 : 1);
  });
  s.wound(free, n.y - 0.36, free, n.y + 0.36, 0.1, 0.1, BONE, 0.8, n.id, 0.12, 9);
}

/** Red all along it, underneath. */
export function drawHeat(s: ShapeBatch, n: Barrier, { from, k, to }: Hung): void {
  s.glowLine(from, n.y, to, n.y, 0.7, 0.7, RED, 0.07 * k);
}
/** The light gets along it now and then; and the end of the thread, while it is on its way. */
export function drawGleam(s: ShapeBatch, n: Barrier, m: Rigging, { k, to, X, Y }: Hung): void {
  const g = wrap(m.clock * 0.5 + n.id * 0.37, 1.7);
  if (g < 0.96) for (const l of STRANDS) s.line(X(g), Y(g, l), X(g + 0.04), Y(g + 0.04, l), 0.045, 0.045, PALE, 0.8, 0.9);
  if (k < 1) s.glow(to, n.y, 0.9, PALE, 0.5);
}
/** Over one that is modelled: that every point of it is hot. */
export function drawOverWeb(s: ShapeBatch, n: Barrier, m: Rigging): void {
  const web = hang(n, m);
  drawGleam(s, n, m, web);
  barbs(n, web, (x, y, a) => {
    s.glow(x, y, 0.42, RED, 0.3 * web.k);
    for (let j = 0; j < 4; j++) {
      const c = Math.cos(a + j * 1.5708) * BARB * web.k;
      const e = Math.sin(a + j * 1.5708) * BARB * web.k;
      s.line(x + c * 0.55, y + e * 0.55, x + c, y + e, 0.026, 0.012, RED, 0.7, 0.8);
      s.glow(x + c, y + e, 0.11, RED, 0.3 * web.k);
    }
  });
}

interface Half {
  /** Where it is still held, and where it was cut. */
  hold: number;
  cut: number;
  y: number;
  age: number;
  /** Held by the wall, or only by the lines at the gap, which will not do it for long. */
  wall: boolean;
  modelled: boolean;
}

/** What you leave of one when you go through it: every strand runs home to whatever still has it. */
export class TornWebs {
  private items: Half[] = [];

  tear(m: Rigging, x: number): void {
    const wall = m.x0 <= -WALL + 0.01 ? -WALL : WALL;
    const free = wall < 0 ? m.x1 : m.x0;
    this.items.push({ hold: wall, cut: x, y: m.y, age: 0, wall: true, modelled: m.modelled }, { hold: free, cut: x, y: m.y, age: 0, wall: false, modelled: m.modelled });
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
    this.each(false, (x0, y0, x1, y1, left) => {
      s.line(x0, y0, x1, y1, 0.045, 0.036, BONE, 0.95 * left, 0.12);
    });
  }
  /** Every length of what is left, and how much longer there is any of it, from 1 to 0. */
  each(modelled: boolean, length: (x0: number, y0: number, x1: number, y1: number, left: number) => void): void {
    for (const h of this.items) {
      if (h.modelled !== modelled) continue;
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
          length(px, py, x, y, 1 - clamp01((h.age - 0.8) / 0.7));
          px = x;
          py = y;
        }
      }
    }
  }
}
