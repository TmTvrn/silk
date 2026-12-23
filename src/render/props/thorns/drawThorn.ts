import { clamp01, vary } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { INK, RED } from "../../palette.ts";
import { Frame } from "../frame.ts";

/** How it is getting on. `u` runs from its tail to its head and `v` off the wall. */
export interface Going {
  readonly id: number;
  readonly floor: number;
  readonly clock: number;
  gait: number;
  /** How hard it is walking, 0 to 1. */
  going: number;
  /** How far its quills stand, how much it has seen of you, and whether its head is up. */
  raise: number;
  alert: number;
  sniff: number;
  /** 0 flat to the wall, 1 rolled up. */
  curl: number;
}

/** Tail to head: where each plate sits, how tall it stands and how stout it is. */
const PLATES = [[-1.0, 0.2, 0.2], [-0.72, 0.36, 0.3], [-0.36, 0.48, 0.38], [0.04, 0.53, 0.41], [0.44, 0.48, 0.38], [0.8, 0.38, 0.31]] as const;
/** The light along their edges, by floor: they take after where they live. */
const EDGES: readonly Rgb[] = [
  [0.2, 0.22, 0.25], [0.22, 0.23, 0.27], [0.25, 0.19, 0.14], [0.29, 0.18, 0.23], [0.15, 0.25, 0.17], [0.19, 0.19, 0.33], [0.29, 0.26, 0.22], [0.27, 0.28, 0.34]
];
const EMBER: Rgb = mix3(INK, RED, 0.2);

const at = new Frame();
const where = { x: 0, y: 0 };

/** Where (u, v) is on its back when its back is bent. */
function onBack(u: number, v: number, bend: number): void {
  if (bend < 0.02) {
    where.x = at.X(u, v);
    where.y = at.Y(u, v);
    return;
  }
  const a = bend * u;
  const pu = Math.sin(a) / bend + Math.sin(a) * v;
  const pv = (Math.cos(a) - 1) / bend + Math.cos(a) * v;
  where.x = at.X(pu, pv);
  where.y = at.Y(pu, pv);
}

/** One spine from (u, v), leaning `a` toward its head: ink all the way, with the heat showing through as it narrows. */
function drawSpine(s: ShapeBatch, u: number, v: number, a: number, len: number, bend: number, hot: number): void {
  onBack(u, v, bend);
  const { x, y } = where;
  onBack(u + Math.sin(a) * len * 0.45, v + Math.cos(a) * len * 0.45, bend);
  const mx = where.x;
  const my = where.y;
  // They hook back a little toward the tail.
  onBack(u + Math.sin(a - 0.16) * len, v + Math.cos(a - 0.16) * len, bend);
  s.tube(x, y, mx, my, 0.12, 0.095, INK, 1.4, 0.5);
  s.limb(mx, my, where.x, where.y, 0.095, 0.016, EMBER, 1.2, 0.4);
  s.limb(mx + (where.x - mx) * 0.3, my + (where.y - my) * 0.3, where.x, where.y, 0.03, 0.022, RED, 0, 0, 0.55 + 0.6 * hot);
  s.glow(where.x, where.y, 0.2 + 0.14 * hot, RED, 0.2 + 0.32 * hot);
}

/** A row of spines, `n` of them, out of step with one another. */
function drawFan(s: ShapeBatch, g: Going, n: number, back: boolean, bend: number): void {
  for (let i = 0; i < n; i++) {
    const k = (i / (n - 1)) * 2 - 1;
    // The ones by its head go up first.
    const up = clamp01(g.raise * 1.25 - 0.25 * (1 - (k + 1) / 2)) + Math.max(0, g.raise - 1);
    const shiver = Math.sin(g.clock * 17 + i * 2.7) * 0.05 * g.alert * (1 - g.curl);
    const fan = k * (back ? 0.98 : 0.66) + (vary(g.id, i + (back ? 9 : 30)) - 0.5) * 0.14;
    // Nothing of it lies longer than it stands.
    const a = -1.08 * (1 - up) * (0.62 + 0.38 * k) + fan * (0.35 + 0.65 * up) + shiver;
    const len = (back ? 1.1 : 0.84) - k * k * 0.22 + (vary(g.id, i) - 0.5) * 0.18;
    drawSpine(s, k * (g.curl > 0.5 ? 1 : 0.8), 0.54 - k * k * 0.14, a, len * (1 - 0.3 * g.curl), bend, 0.25 + 0.75 * Math.max(g.alert, 0.4 * up));
  }
}

/** A spiked crawler, standing on (x, y) with its back turned by `angle`; `side` is the way its head goes round. */
export function drawThorn(s: ShapeBatch, x: number, y: number, angle: number, side: number, g: Going): void {
  at.set(x, y, angle, side > 0 ? -1 : 1, 1);
  const bend = g.curl * 2.5;
  const edge = EDGES[g.floor] ?? (EDGES[0] as Rgb);
  s.shade(at.X(0, 0.6), at.Y(0, 0.6), 1.9, 0.5);
  if (g.curl < 0.6) drawFeet(s, g, bend);
  drawFan(s, g, 7, true, bend);

  // The wave of its walking runs through the plates from the tail.
  for (let i = 0; i < PLATES.length; i++) {
    const [u0, tall, r] = PLATES[i] as (typeof PLATES)[number];
    const wave = Math.sin(g.gait - i * 0.95);
    const u = u0 + wave * 0.1 * g.going;
    const h = tall * (1 + 0.16 * g.going * Math.cos(g.gait - i * 0.95) + 0.02 * Math.sin(g.clock * 2.1 + i * 0.4));
    onBack(u, 0.1, bend);
    const ax = where.x;
    const ay = where.y;
    onBack(u - 0.05, h, bend);
    s.limb(ax, ay, where.x, where.y, r, r * 0.92, INK, 0.95, 0.4);
    // Each laps over the one behind it.
    onBack(u - r * 0.62, 0.16, bend);
    const bx = where.x;
    const by = where.y;
    onBack(u - r * 0.5 - 0.05, h + r * 0.52, bend);
    s.line(bx, by, where.x, where.y, 0.026, 0.018, edge, 0.8);
  }
  drawHead(s, g, bend, edge);
  drawFan(s, g, 4, false, bend);
}

function drawFeet(s: ShapeBatch, g: Going, bend: number): void {
  for (let i = 0; i < 6; i++) {
    const u = -0.86 + i * 0.36;
    const p = g.gait * 1.0 - i * 1.05;
    const step = Math.sin(p) * 0.14 * (0.2 + g.going);
    const lift = Math.max(0, Math.cos(p)) * 0.13 * g.going;
    const v = 0.05 + g.curl * 0.3;
    onBack(u, 0.3, bend);
    const hx = where.x;
    const hy = where.y;
    onBack(u + 0.12 + step * 0.5, 0.46 + lift * 0.5, bend);
    const kx = where.x;
    const ky = where.y;
    onBack(u + 0.2 + step, v + lift, bend);
    s.limb(hx, hy, kx, ky, 0.08, 0.06, INK, 1.2, 0.3);
    s.limb(kx, ky, where.x, where.y, 0.06, 0.022, INK, 1.2, 0.3);
  }
}

/** Low to the wall while it walks, up when it is wondering, and drawn in when it has found you. */
function drawHead(s: ShapeBatch, g: Going, bend: number, edge: Rgb): void {
  const nod = g.sniff * Math.sin(g.clock * 9) * 0.05;
  const u = 1.08 - g.alert * 0.06 + g.sniff * 0.06;
  const v = 0.27 + g.sniff * 0.17 + nod + g.alert * 0.06;
  onBack(u, v, bend);
  s.ball(where.x, where.y, 0.25, INK, 1.35, 0.6);
  if (g.curl < 0.5) {
    for (let i = 0; i < 2; i++) {
      // Feelers: one taps the wall while the other tastes the air.
      const beat = Math.sin(g.clock * (5 + 3 * g.sniff) + i * Math.PI);
      const len = 1 - 0.35 * g.alert;
      onBack(u + 0.18, v + 0.05 + i * 0.1, bend);
      const ax = where.x;
      const ay = where.y;
      onBack(u + 0.42 * len, v + 0.1 + i * 0.22 + beat * 0.05, bend);
      s.line(ax, ay, where.x, where.y, 0.026, 0.02, edge, 0.95);
      const bx = where.x;
      const by = where.y;
      onBack(u + 0.74 * len, v - 0.06 + i * 0.36 + beat * (0.1 + 0.08 * g.sniff), bend);
      s.line(bx, by, where.x, where.y, 0.02, 0.01, edge, 0.95);
    }
  }
  const look = 0.045 + 0.02 * g.alert;
  for (let i = 0; i < 2; i++) {
    onBack(u + 0.15, v - 0.05 + i * 0.17, bend);
    s.ball(where.x, where.y, look, RED, 0, 0, 1.2 + g.alert);
  }
  if (g.alert > 0.1) s.glow(where.x, where.y, 0.3, RED, 0.25 * g.alert);
}
