import { vary } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, GOLD, INK, PALE, RED } from "../../palette.ts";
import { Frame } from "../frame.ts";
import { drawGrubHead, drawWings } from "./drawGrub.ts";
import type { LanternMind } from "./lanternMind.ts";
import { BELLY } from "./lanternMind.ts";

const SIDES = [-1, 1] as const;
const AMBER: Rgb = [0.98, 0.52, 0.17];
const WOOD: Rgb = [0.06, 0.035, 0.028];
const TASSEL: Rgb = [0.3, 0.16, 0.1];
const SHELL: Rgb = [0.03, 0.026, 0.036];
const EMBER: Rgb = mix3(INK, RED, 0.2);

const at = new Frame();
const head = new Frame();

/** Where its belly is, and what it is doing with the rest of itself. */
function stand(m: LanternMind, x: number, y: number): void {
  const q = m.squash.at;
  // It rises a little on every downstroke, and sinks back between.
  at.set(x, y + heaveOf(m), m.lean.at, 1 + q * 0.6, 1 - q);
  // Its head stays nearer level than the rest of it.
  head.set(at.X(0, 0.86), at.Y(0, 0.86), m.lean.at * 0.45, 1);
}
/** How far it is lifted by the stroke of its wings. */
export const heaveOf = (m: LanternMind): number => Math.sin(m.beat - 1.2) * 0.07 * (1 - m.doze) * (0.5 + m.effort * 0.5);

/** The light it throws on the wall, and what it hangs by. All there is to draw under one that is modelled. */
export function drawUnderLantern(s: ShapeBatch, m: LanternMind, x: number, y: number, armour: number, hook: number): void {
  stand(m, x, y);
  // The light is all on the side you can hold.
  const open = -armour * 0.5;
  s.glow(at.X(open, 0), y, 3.3, GOLD, 0.05 + 0.15 * m.lit);
  if (m.doze > 0.02 || hook > 0) drawHook(s, m, y, hook);
}

/** And what shines through the paper, over it: the flame, and the points of its armour. */
export function drawOverLantern(s: ShapeBatch, m: LanternMind, x: number, y: number, armour: number, load: number): void {
  stand(m, x, y);
  drawFlame(s, m, armour, load, 0.45);
}
function drawFlame(s: ShapeBatch, m: LanternMind, armour: number, load: number, k: number): void {
  s.glow(at.X(m.flame * 0.8 - armour * 0.15, -0.12), at.Y(m.flame * 0.8, -0.12), 0.85, mix3(GOLD, PALE, 0.35), (0.16 * m.lit + 0.18 * load) * k);
}

/** One lantern grub, belly at (x, y). `armour` is the side it is armoured on and `load` how tight you have the line. */
export function drawLantern(s: ShapeBatch, m: LanternMind, x: number, y: number, armour: number, load: number, hook: number): void {
  drawUnderLantern(s, m, x, y, armour, hook);
  const q = m.squash.at;
  drawWings(s, head, -0.14, 1 - 0.06 * m.dread, m.beat, m.effort, Math.max(m.doze, m.shy * 0.25), 1);
  if (m.effort > 0.7) drawWings(s, head, -0.14, 1, m.beat - 1.1, m.effort, 0, 0.22);
  s.shade(x, y, 1.6, 0.4);
  drawFeet(s, m);
  drawTassel(s, m);

  at.limb(s, -0.24, -0.8, 0.24, -0.8, 0.12, 0.12, WOOD, 1.1, 0.5);
  s.paper(at.X(0, -0.86), at.Y(0, -0.86), at.X(0, 0.84), at.Y(0, 0.84), BELLY * 0.95 * (1 + q * 0.6), AMBER, m.yaw.at, m.lit, m.flame, load);
  drawFlame(s, m, armour, load, 1);
  at.limb(s, -0.3, 0.8, 0.3, 0.8, 0.15, 0.15, WOOD, 1.1, 0.5);
  at.line(s, -0.3, 0.88, 0.3, 0.88, 0.02, 0.02, mix3(GOLD, INK, 0.5), 0.6);
  if (armour !== 0) drawArmour(s, m, armour);
  drawGrubHead(s, head, 0, 1, m);
}

/** Four of them, treading air. */
function drawFeet(s: ShapeBatch, m: LanternMind): void {
  for (let i = 0; i < 4; i++) {
    const o = i < 2 ? -1 : 1;
    const wide = i % 2 ? 0.36 : 0.16;
    const kick = Math.sin(m.clock * (3 + 15 * m.dismay) + i * 1.9) * (0.035 + 0.13 * m.dismay);
    const drag = m.dangle.at * 0.22;
    const tuck = m.doze * 0.24;
    const ku = o * wide * 1.35 + kick * 0.5 + drag * 0.5;
    const kv = -1.08 + tuck * 0.5 + Math.abs(kick) * 0.3;
    at.limb(s, o * wide * 0.8, -0.78, ku, kv, 0.05, 0.042, INK, 1.1, 0.2);
    at.limb(s, ku, kv, o * wide * 0.95 + kick + drag, -1.34 + tuck, 0.042, 0.018, INK, 1.1, 0.2);
  }
}

/** A tassel on the end of it, always the last to hear. */
function drawTassel(s: ShapeBatch, m: LanternMind): void {
  const d = m.dangle.at;
  const u = d * 0.3;
  at.line(s, 0, -0.9, u, -1.14, 0.024, 0.024, TASSEL, 1);
  at.ball(s, u, -1.18, 0.075, TASSEL, 0.6, 0.3);
  for (let i = -1; i <= 1; i++) {
    const f = u + i * 0.055 + d * 0.42 + Math.sin(m.clock * 4 + i) * 0.012;
    at.limb(s, u + i * 0.035, -1.22, f, -1.6 + Math.abs(i) * 0.05, 0.04, 0.028, TASSEL, 0.4, 0);
  }
}

/** Hung up by its hook, dozing. */
function drawHook(s: ShapeBatch, m: LanternMind, y: number, top: number): void {
  const u = head.X(0, 0.62);
  const v = head.Y(0, 0.62);
  if (top > 0) {
    s.line(u, v + 0.32, m.x, y + top, 0.05, 0.03, INK, 0.95, 0, 0.2);
    s.line(u + 0.04, v + 0.4, m.x + 0.04, y + top * 0.7, 0.016, 0.016, BONE, 0.5, 0, 0);
  }
  s.ring(u, v + 0.14, 0.19, 0.05, BONE, 0.4 * Math.max(m.doze, top > 0 ? 1 : 0));
}

/** A coat of plates down one side of it, bristling: dark where the other side is bright. */
function drawArmour(s: ShapeBatch, m: LanternMind, side: number): void {
  const bristle = m.pride * 0.09 + Math.sin(m.clock * 2.1) * 0.02 + Math.sin(m.clock * 31) * 0.03 * m.pride * (Math.sin(m.clock * 1.3) > 0.7 ? 1 : 0);
  for (let i = 0; i < 7; i++) {
    const k = (i - 3) / 3;
    const a = k * 1.2;
    const len = 0.86 - k * k * 0.2 + (vary(m.id, i) - 0.5) * 0.14 + bristle;
    const c = Math.cos(a);
    const n = Math.sin(a);
    const tip = Math.sin(a + k * 0.16);
    const r0 = BELLY * 0.92;
    const m0 = r0 + len * 0.45;
    const r1 = r0 + len;
    at.limb(s, side * c * r0, n * r0, side * c * m0, n * m0, 0.12, 0.09, INK, 1.4, 0.5);
    at.limb(s, side * c * m0, n * m0, side * c * r1, tip * r1, 0.09, 0.016, EMBER, 1.2, 0.4);
    at.limb(s, side * c * (m0 + 0.12), n * (m0 + 0.12), side * c * r1, tip * r1, 0.03, 0.02, RED, 0, 0, 0.8);
    s.glow(at.X(side * c * r1, tip * r1), at.Y(side * c * r1, tip * r1), 0.28, RED, 0.36);
  }
  // Plates lapped from the edge inward, each with a bright lip.
  for (let i = 0; i < 5; i++) {
    const v = 0.66 - i * 0.33;
    const w = Math.sqrt(Math.max(0.05, 1 - v * v * 0.95));
    at.limb(s, side * (0.2 + 0.08 * w), v, side * (w * 0.92 - 0.1), v * 0.96, 0.17, 0.24, SHELL, 1.1, 0.55);
    at.line(s, side * (0.14 + 0.05 * w), v - 0.15, side * (w * 0.92), v * 0.96 - 0.2, 0.018, 0.024, mix3(BONE, INK, 0.62), 0.7);
  }
  for (const o of SIDES) at.ball(s, side * 0.36, o * 0.42, 0.045, BONE, 0.5, 0.6);
}
