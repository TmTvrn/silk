import { vary } from "../../shared/math.ts";
import { LANTERN } from "../../sim/tuning.ts";
import type { Lantern } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, INK, PALE } from "../palette.ts";
import { drawQuill } from "./quill.ts";

/** A paper-bellied grub on moth wings, lit from inside. `load` is how tight your line is, 0 when nobody holds it. */
export function drawLantern(s: ShapeBatch, b: Lantern, t: number, held: boolean, load: number): void {
  const R = LANTERN.RADIUS;
  const { x, y } = b;
  const work = held ? 1 : 0;
  const beat = Math.sin(t * (held ? 58 : 34) + b.sway);
  const lit = 0.66 + 0.08 * Math.sin(t * 3.1 + b.sway) + 0.16 * load;

  s.glow(x, y, 3.4, GOLD, 0.16 + 0.2 * load);
  // Wings: each stroke drawn as a fan of veins, soft where it moves fastest.
  for (const o of [-1, 1]) {
    for (const [len, lift, w] of [[2.0, 0.62, 1], [1.35, 0.05, 0.75]] as const) {
      for (let g = 0; g < 2; g++) {
        const swing = lift + (beat * (g ? -1 : 1)) * (0.34 + 0.12 * work);
        for (let i = 0; i < 5; i++) {
          const a = swing + (i - 2) * 0.115;
          const r = len * (1 - Math.abs(i - 1.6) * 0.07);
          const ex = x + o * (0.2 + Math.cos(a) * r);
          const ey = y + 0.72 + Math.sin(a) * r;
          s.limb(x + o * 0.2, y + 0.72, ex, ey, 0.03, 0.13 * w, mix3(BONE, GOLD, 0.25), 0.3, 0, 0.12, g ? 0.12 : 0.3);
          if (!g) s.line(x + o * 0.2, y + 0.72, ex, ey, 0.02, 0.008, BONE, 0.5);
        }
      }
    }
  }
  s.shade(x, y, 1.6, 0.45);
  // Legs tucked under, trailing a little.
  for (let i = 0; i < 6; i++) {
    const u = (i - 2.5) / 2.5;
    const k = Math.sin(t * 5 + i * 1.7) * 0.07;
    s.limb(x + u * 0.42, y - 0.72, x + u * 0.66 + k, y - 1.12, 0.045, 0.035, INK, 1.1, 0.2);
    s.limb(x + u * 0.66 + k, y - 1.12, x + u * 0.5 + k * 2, y - 1.42, 0.035, 0.01, INK, 1.1, 0.2);
  }
  const paper: Rgb = mix3([0.86, 0.47, 0.17], [0.95, 0.58, 0.22], load);
  s.ball(x, y, R * 0.94, paper, 0.5, 0.08, lit * 0.62);
  s.glow(x, y - 0.08, 0.8, mix3(GOLD, PALE, 0.3 + 0.2 * load), 0.42 + 0.16 * load);
  // Ribs of a paper lantern.
  for (let k = -3; k <= 3; k++) {
    const w = Math.sin(k * 0.46) * R * 0.95;
    let ax = x;
    let ay = y + R * 0.9;
    for (let i = 1; i <= 8; i++) {
      const v = Math.PI * (i / 8);
      const cx = x + w * Math.sin(v);
      const cy = y + Math.cos(v) * R * 0.9;
      s.line(ax, ay, cx, cy, 0.022, 0.022, [0.16, 0.07, 0.03], 0.62);
      ax = cx;
      ay = cy;
    }
  }
  s.limb(x - 0.24, y - 0.86, x + 0.24, y - 0.86, 0.13, 0.13, INK, 1.2, 0.4);
  s.limb(x - 0.3, y + 0.84, x + 0.3, y + 0.84, 0.17, 0.17, INK, 1.2, 0.4);
  s.ball(x, y + 1.08, 0.27, INK, 1.3, 0.5);
  for (const o of [-1, 1]) {
    s.ball(x + o * 0.12, y + 1.13, 0.05, PALE, 0, 0, 0.9);
    s.line(x + o * 0.1, y + 1.28, x + o * 0.36, y + 1.66, 0.022, 0.016, INK, 1);
    s.line(x + o * 0.36, y + 1.66, x + o * 0.66, y + 1.7 + beat * 0.03, 0.016, 0.03, BONE, 0.7);
  }
  if (b.roosting) {
    // Still hung up by its hook, dozing.
    s.line(x, y + 1.35, x, y + 13, 0.05, 0.03, INK, 0.95, 0, 0.2);
    s.line(x + 0.04, y + 1.6, x + 0.04, y + 9, 0.016, 0.016, BONE, 0.55, 0, 0);
    s.ring(x, y + 1.6, 0.2, 0.05, BONE, 0.5);
  }
  if (b.armour !== 0) {
    // Armour down one side: a shield of plates, bristling.
    const c = b.armour > 0 ? 0 : Math.PI;
    for (let i = 0; i < 7; i++) {
      const u = (i - 3) / 3;
      const a = c + u * 1.24;
      drawQuill(s, x + Math.cos(a) * R * 0.9, y + Math.sin(a) * R * 0.9, a, 0.92 - u * u * 0.2 + (vary(b.id, i) - 0.5) * 0.14, u * 0.2, 0.55 + 0.25 * Math.sin(t * 4 + i));
    }
    for (let i = 0; i < 6; i++) {
      const a = c + ((i - 2.5) / 2.5) * 1.2;
      s.ball(x + Math.cos(a) * R * 0.84, y + Math.sin(a) * R * 0.84, 0.32, INK, 1.35, 0.55);
    }
  }
}
