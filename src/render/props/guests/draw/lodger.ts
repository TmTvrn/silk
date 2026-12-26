import { clamp01, lerp, smooth } from "../../../../shared/math.ts";
import { ARENA, GUESTS } from "../../../../sim/tuning.ts";
import type { Lodger } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { BONE, INK, PALE, RED } from "../../../palette.ts";
import { Frame } from "../../frame.ts";
import type { Senses } from "../../senses.ts";
import { carried } from "../carry.ts";
import type { GuestMind } from "../mind.ts";

const TWEED: Rgb = [0.2, 0.17, 0.15];
const SKIN: Rgb = [0.34, 0.16, 0.1];
const WINE: Rgb = [0.4, 0.06, 0.09];
const HAT: Rgb = [0.09, 0.08, 0.075];
const CASE: Rgb = [0.4, 0.2, 0.09];

/** How he is holding himself. */
export interface Stance {
  x: number;
  y: number;
  /** The way he faces, going from one to the other as he turns in the air; and how far he is tipped forward. */
  faces: number;
  tip: number;
  /** 1 in the middle of his leap, with everything streaming behind him. */
  flying: number;
  /** 1 as his feet reach the wall. */
  lands: number;
  /** How near he is to biting you, 0 to 1. */
  bite: number;
  /** How much of him there is from front to back, for getting into cracks: 1, and next to nothing as he goes. */
  slim: number;
}
const how: Stance = { x: 0, y: 0, faces: 1, tip: 0, flying: 0, lands: 0, bite: 0, slim: 1 };

export function stanceOf(g: Lodger, m: GuestMind): Stance {
  const { BITE, JUMP, STAY } = GUESTS.LODGER;
  const { going, x, y } = carried(m, g.x, g.y, 0.35);
  const k = g.jump > 0 ? clamp01(1 - g.jump / JUMP) : going > 0 && m.left === 0 ? 1 - going : 1;
  const away = m.left === 0 && g.awake ? smooth(clamp01((g.age - STAY + 0.45) / 0.45)) : 0;
  how.flying = m.left > 0 ? 1 : Math.sin(k * Math.PI);
  // Off the way he means to go, and round in the air to land with his back to it.
  how.faces = g.side * lerp(1, -1, smooth(clamp01((k - 0.5) / 0.42)));
  how.tip = how.flying * (k < 0.6 ? 1 : 0.6) * 0.95;
  const landed = m.since.acts - JUMP;
  how.lands = landed > 0 && landed < 0.35 ? Math.sin((1 - landed / 0.35) * Math.PI * 0.5) ** 2 : 0;
  how.bite = m.left > 0 ? 0 : clamp01(g.bite / BITE);
  // When he has been here as long as he may, he draws himself in and goes between two bricks.
  how.slim = 1 - 0.97 * away;
  how.x = x + g.side * away * 0.7 + (g.side * how.lands * 0.15);
  how.y = y + how.flying * 0.5 * (m.left > 0 ? 0 : 1) + smooth(clamp01(how.bite * 2.4)) * 1.15;
  return how;
}

const at = new Frame();

export function drawLodger(s: ShapeBatch, g: Lodger, m: GuestMind): void {
  const { bite, faces, flying, lands, slim, tip, x, y } = stanceOf(g, m);
  const o = faces < 0 ? -1 : 1;
  at.set(x, y, -o * tip + m.left * 6 * g.side - o * bite * 0.35, o * slim * (0.6 + 0.4 * Math.abs(faces)), 1 - 0.14 * lands);
  s.shade(x, y, 1.5, 0.4);
  const swing = Math.sin(m.clock * 2.2) * 0.06;
  // Two feet on the wall, or both of them out behind him; and two with nothing to do.
  for (const [i, [ku, kv, fu, fv]] of ([[0.3, -0.85, -0.7, -1.25], [0.4, -0.7, 0.42, -1.3], [0.36, -0.78, -0.74, -1.02], [0.52, -0.62, 0.5, -1.2]] as const).entries()) {
    const [kx, ky] = [lerp(ku, -0.5, flying), lerp(kv, -1, flying)];
    const [fx, fy] = [lerp(fu, -1, flying) + (i % 2 ? swing : 0), lerp(fv, -1.9, flying)];
    at.limb(s, 0, -0.45, kx, ky, 0.15, 0.1, TWEED, 1);
    for (let n = 0; n < 4; n++) at.limb(s, lerp(kx, fx, n / 4), lerp(ky, fy, n / 4), lerp(kx, fx, (n + 1) / 4), lerp(ky, fy, (n + 1) / 4), 0.085, 0.075, n % 2 ? BONE : WINE, 0.8);
    at.ball(s, fx + 0.06, fy, 0.1, BONE, 0.8);
  }
  // The coat, with its skirts wherever the wind has them.
  const fly = flying * 0.9 + m.vx * 0.004 * o;
  for (const [u, w] of [[-0.42, 0.3], [-0.12, 0.34], [0.2, 0.26]] as const) at.limb(s, u * 0.6, -0.1, u - fly, -1 + fly * 0.7 + swing, 0.33, w, TWEED, 1);
  at.limb(s, 0.02, 0.55, 0, -0.1, 0.3, 0.42, TWEED, 1);
  at.limb(s, 0.26, 0.35, 0.3, -0.2, 0.13, 0.15, [0.24, 0.32, 0.46], 0.7);
  at.limb(s, 0.1, 0.45, 0.45, 0.12, 0.16, 0.13, TWEED, 1);
  at.limb(s, 0.45, 0.12, 0.76, -0.04 + swing, 0.1, 0.07, WINE, 1);
  // All he has.
  at.limb(s, 0.5 - fly * 0.4, -0.52 + swing, 1.04 - fly * 0.4, -0.52 + swing, 0.25, 0.25, CASE, 1, 0.4);
  at.line(s, 0.45, 0.72, -0.1 - fly, 0.55 - fly * 0.2 + swing, 0.09, 0.07, [0.62, 0.36, 0.12], 1);
  const v = 1.02 + Math.sin(m.clock * 1.6) * 0.02;
  at.limb(s, 0.34, v + 0.1, 0.44, v - 0.16, 0.26, 0.19, SKIN, 1.1, 0.4);
  if (bite > 0) at.limb(s, 0.6, v - 0.2, 0.68, v - 0.2 - 0.75 * bite, 0.07, 0.015, RED, 0.6, 0.6, 0.5 * bite);
  at.limb(s, 0.62, v - 0.1, 0.58, v - 0.42, 0.1, 0.03, [0.3, 0.27, 0.24], 0.9);
  at.ball(s, 0.52, v + 0.1, 0.11, PALE, 0.3, 0.9, 0.2);
  at.ball(s, 0.57, v + 0.08, 0.055, INK, 0, 0.9);
  at.limb(s, 0, v + 0.3, 0.66, v + 0.24, 0.05, 0.05, HAT, 1.2);
  at.limb(s, 0.28, v + 0.4, 0.27, v + 0.52, 0.27, 0.22, HAT, 1.2);
}

/** His sting comes out from under his moustache, and it is the only bright thing about him. */
export function shineLodger(s: ShapeBatch, g: Lodger, m: GuestMind, now: Senses): void {
  const { bite, x, y } = stanceOf(g, m);
  if (bite > 0) {
    const o = -g.side;
    const k = bite * bite;
    const [tx, ty] = [now.youX + o * 0.15, now.youY + 0.45];
    s.line(x + o * 0.72, y + 0.5, tx, ty, 0.03, 0.05, RED, 0.5 + 0.5 * k, 0.8);
    s.glow(tx, ty, 0.45 + 0.7 * k, RED, 0.35 + 0.5 * k);
    s.ring(tx, ty, 1.7 - 1.3 * bite, 0.05, RED, 0.2 + 0.7 * k);
    s.glow(x + o * 0.55, y + 1.12, 0.35, RED, 0.3 + 0.3 * k);
  } else if (g.jump > 0) {
    // Where he is going to be: do not be there.
    const k = 1 - g.jump / GUESTS.LODGER.JUMP;
    const wall = g.side * ARENA.HALF_WIDTH;
    s.glowLine(wall, g.y - 1.1, wall, g.y + 1.1, 0.3, 0.3, RED, 0.16 + 0.3 * k);
  }
}
