import { clamp01, vary } from "../../../../shared/math.ts";
import { ARENA, GUESTS } from "../../../../sim/tuning.ts";
import type { Kettle } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import { mix3 } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { INK, PALE, RED } from "../../../palette.ts";
import { Frame } from "../../frame.ts";
import type { GuestMind } from "../mind.ts";

const COPPER: Rgb = [0.46, 0.19, 0.1];
const BRASS: Rgb = [0.6, 0.4, 0.15];
const IRON: Rgb = [0.07, 0.066, 0.068];
const STEAM: Rgb = [0.72, 0.74, 0.74];
const { BLOW, WHISTLE } = GUESTS.KETTLE;
/** Puffs up each wall, and out of the spout. */
const PUFFS = 50;
const JET = 9;
/** It is both walls from end to end that scald, wherever the kettle is: so there is steam as far as the tallest window sees. */
const TALL = 52;
const round = (y: number): number => y - TALL * Math.round(y / TALL);
const at = new Frame();

const boiling = (g: Kettle): number => (g.mood === "cold" ? 0 : clamp01(g.clock / WHISTLE));

/** A copper kettle on a chain, with a dial that says how it is feeling. */
export function drawKettle(s: ShapeBatch, g: Kettle, m: GuestMind): void {
  const { clock: t } = m;
  const boils = boiling(g);
  const shake = 0.07 * boils;
  const x = g.x + Math.sin(t * 97) * shake;
  const y = g.y + Math.cos(t * 83) * shake - m.left * m.left * 26;
  at.set(x, y, Math.sin(t * 1.1) * 0.04 + m.left * 1.4 + Math.sin(t * 61) * shake * 0.4, 1 + 0.05 * boils, 1);
  if (m.left === 0) for (let i = 0; i < 94; i++) s.line(at.X(0, 2.6) - (i % 2) * 0.04, g.y + 2.6 + i * 0.5, at.X(0, 2.6) - (i % 2) * 0.04, g.y + 2.95 + i * 0.5, i % 2 ? 0.05 : 0.13, i % 2 ? 0.05 : 0.13, IRON, 1);
  const pot = mix3(COPPER, RED, boils * (0.35 + 0.3 * Math.sin(boils * boils * 34)));
  for (const side of [-1, 1]) {
    at.limb(s, side * 1.25, 0.6, side * 1.3, 1.7, 0.09, 0.09, IRON, 1.3);
    at.limb(s, side * 1.3, 1.7, 0, 2.5, 0.09, 0.14, IRON, 1.3);
    at.ball(s, side * 0.7, -1.3, 0.2, IRON);
  }
  at.limb(s, 1.2, -0.5, 1.95, 0.1, 0.42, 0.24, pot, 1.2, 0.8);
  at.limb(s, 1.95, 0.1, 2.5, 1, 0.24, 0.2, pot, 1.2, 0.8);
  at.ball(s, 2.6, 1.08, 0.24, BRASS, 1.2, 1);
  at.limb(s, -0.25, -0.3, 0.25, -0.3, 1.22, 1.22, pot, 1.2, 0.8, boils * 0.3);
  at.line(s, -1.42, -0.32, 1.42, -0.32, 0.08, 0.08, BRASS, 0.9);
  const lid = 1 + 0.3 * boils * Math.max(0, Math.sin(t * 46)) + (g.mood === "blows" ? 0.7 : 0);
  at.limb(s, -0.5, lid, 0.5, lid + 0.1 * Math.sin(t * 37) * boils, 0.2, 0.2, pot, 1.3, 0.8);
  at.ball(s, 0, lid + 0.42, 0.18, [0.2, 0.06, 0.03], 1.2, 0.8);

  at.ball(s, 0, 0.12, 0.55, BRASS, 1, 1);
  at.ball(s, 0, 0.12, 0.45, PALE, 0, 0, 0.1);
  const a = 3.5 - 3.85 * (1 - (1 - boils) ** 3);
  at.line(s, 0.3, 0.02, 0.36, 0.3, 0.07, 0.07, RED, 1);
  at.line(s, 0, 0.12, Math.cos(a) * 0.4, 0.12 + Math.sin(a) * 0.4, 0.05, 0.03, INK, 1);
}

/** One puff of steam: pale where the lamp gets at it, and nothing at all at its edge. */
function puff(s: ShapeBatch, x: number, y: number, r: number, a: number): void {
  s.shade(x, y, r, a, STEAM);
  s.shade(x - r * 0.2, y + r * 0.25, r * 0.55, a * 0.6, PALE);
}

/** A jet from the spout and red up both walls for as long as it whistles, and then the walls are steam from end to end. */
export function shineKettle(s: ShapeBatch, g: Kettle, m: GuestMind): void {
  const boils = boiling(g);
  if (boils === 0) return;
  const { clock: t } = m;
  const blown = g.mood === "blows" ? g.clock - WHISTLE + m.left : -1;
  const over = clamp01((blown - BLOW) / 0.32);
  if (m.left === 0) {
    s.glow(g.x, g.y, 2.6 + boils, RED, 0.2 + 0.5 * boils);
    for (let i = 0; i < JET; i++) {
      const u = (t * 2.4 + i / JET) % 1;
      const wide = blown >= 0 ? 1.8 : 1;
      puff(s, g.x + 2.75 + u * 3.4 * wide, g.y + 1.25 + u * 2.6 + 0.2 * Math.sin(i * 5 + t * 9), (0.16 + u * 0.75) * wide, 0.6 * boils * (1 - u));
    }
    // The whistle, for those who play without the sound.
    for (const d of [0, 0.33, 0.66]) {
      const u = (t * 2.2 + d) % 1;
      s.ring(g.x + 2.65, g.y + 1.1, 0.4 + 1.9 * u, 0.05, RED, 0.8 * (1 - u) * boils);
    }
  }
  for (const side of [-1, 1]) {
    const wall = side * ARENA.HALF_WIDTH;
    if (blown < 0) {
      // Where it is going to be: red, and quicker and quicker, all the way up and down.
      const beat = 0.5 + 0.5 * Math.sin(boils * boils * 34);
      s.glowLine(wall - side * 0.4, -TALL, wall - side * 0.4, TALL, 1.7, 1.7, RED, boils * (0.1 + 0.24 * beat));
      for (let i = 0; i < 13; i++) {
        const u = (t * 1.6 + vary(i, side + 2)) % 1;
        puff(s, wall - side * (0.2 + u * 0.4), round(g.y + i * 4) + u * 2, 0.25 + u * 0.4, 0.35 * boils * (1 - u));
      }
      continue;
    }
    const full = clamp01(blown / 0.08) * (1 - over);
    if (full <= 0) continue;
    s.glowLine(wall, -TALL, wall, TALL, 3, 3, PALE, 0.35 * full);
    for (let i = 0; i < PUFFS; i++) {
      // Up they go, each at its own pace, and further out into the shaft the older they are.
      const u = (blown * (0.9 + 0.7 * vary(i, 1)) + vary(i, side + 4)) % 1;
      const y = round(g.y + (i * TALL) / PUFFS) + u * 7 - 3 + over * 3;
      const sway = Math.sin(i * 2.4 + t * 5) * 0.3;
      puff(s, wall - side * (0.3 + 1.2 * vary(i, 7) + u * 0.7 + over * 1.2) + sway, y, 1.6 + 0.8 * u + over, 0.5 * full * (1 - 0.35 * u));
    }
  }
}
