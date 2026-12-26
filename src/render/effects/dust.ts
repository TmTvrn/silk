import { clamp01, wrap } from "../../shared/math.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Lift } from "../../sim/types.ts";
import type { Camera } from "../camera.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { TUFT } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";
import type { Footfall } from "../weaver/weaverRig.ts";
import type { Particles } from "./particles.ts";

/** What comes off old walls, by where on them it was. */
export const MIST: Rgb = [0.5, 0.55, 0.6];
export const MORTAR: Rgb = [0.5, 0.5, 0.52];
export const CHALK: Rgb = [0.6, 0.6, 0.62];

/** Her feet, taking hold. */
export function dustFootfalls(footfalls: Footfall[], particles: Particles, camera: Camera): void {
  for (const f of footfalls) {
    if (Math.abs(f.x) <= ARENA.HALF_WIDTH - 0.5) continue;
    // Pressed out from under the claw, along the wall.
    for (const o of f.hard ? [-1, 1] : [-1]) {
      particles.spray("dust", f.hard ? 2 : 1, f.x, f.y + o * 0.2, -Math.sign(f.x) * 0.5, o, { spread: 0.35, speed: [1, f.hard ? 7 : 2.5], life: 0.6, size: f.hard ? 0.9 : 0.5, colour: MORTAR, gravity: -1, drag: 4 });
    }
    if (f.hard) camera.shake(0.12);
  }
  footfalls.length = 0;
}

/** The lift grinds its way up, and the shaft fills with what it knocks loose, well ahead of it. */
export function grindLift(lift: Lift | null, particles: Particles, floor: number, warm: Rgb, dt: number): void {
  if (!lift || lift.speed === 0 && lift.age === 0 || Math.random() >= dt * (lift.speed > 0.5 ? 26 : 5)) return;
  const o = Math.random() < 0.5 ? -1 : 1;
  // Lit by the floor, but never so warm that it could be a lamp.
  const dust = mix3([0, 0, 0], mix3(warm, MORTAR, 0.7), 0.6);
  particles.spray("spark", 3, o * 9.7, lift.y - 1, -o * 0.5, 1, { spread: 0.5, speed: [9, 30], life: 0.8, size: 0.06, colour: mix3(GOLD, PALE, 0.3), gravity: -16, drag: 0.6 });
  particles.spray("dust", 1, o * 9, Math.max(lift.y, floor), -o * 0.2, 1, { spread: 0.5, speed: [3, 11], life: 1.8, size: 1.7, colour: dust, gravity: 3, drag: 0.8 });
}

/** Dust in the light, drifting past as she climbs, and drawn out into streaks when it goes by fast. */
export function drawDustMotes(s: ShapeBatch, scroll: number, rush: number, reduced: boolean, light: Rgb, t: number): void {
  for (let i = 0; i < 34; i++) {
    const a = Math.sin(i * 127.1) * 43758.5;
    const b = Math.sin(i * 311.7) * 43758.5;
    const depth = 0.6 + (i % 5) * 0.16;
    const span = 42;
    const y = wrap((b - Math.floor(b)) * span - scroll * depth, span) - span / 2 + 1;
    const x = ((a - Math.floor(a)) * 2 - 1) * 10.5 + Math.sin(t * 0.3 + i) * 0.7;
    const up = clamp01((y + 14) / 28);
    const alpha = 0.38 * up * up * (0.6 + 0.4 * Math.sin(t * 0.8 + i * 2.1));
    const drawn = rush * depth * (reduced ? 0.4 : 2.2);
    s.glowLine(x, y, x, y + drawn, 0.07 + depth * 0.05, 0.05, light, i % 3 === 0 ? alpha : alpha * 0.45);
    // Two in three of them you can make out: a bit of fluff, or a hair, turning over.
    const turn = t * (0.5 + 0.1 * (i % 4)) + i * 1.7;
    const seen = Math.min(1, alpha * 2.6) * (1 - clamp01(rush * 1.5));
    if (seen < 0.03) continue;
    if (i % 3 === 1) s.scrap(TUFT, x, y, 0.05 + depth * 0.035, 0.7 * Math.sin(turn), turn * 0.6, light, i, seen, 0.3);
    if (i % 3 === 2) {
      const c = Math.cos(turn) * 0.17;
      const n = Math.sin(turn) * 0.17;
      s.cord(x - c, y - n, x + n * 0.35, y - c * 0.35, 0.008, 0.012, light, seen, 0.3, 0, 0, 0);
      s.cord(x + n * 0.35, y - c * 0.35, x + c, y + n, 0.012, 0.006, light, seen, 0.3, 0, 0, 0);
    }
  }
}
