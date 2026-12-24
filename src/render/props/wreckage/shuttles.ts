/**
 * The weaver's shuttle, shot across the shaft on a wire. A red wire comes tight
 * at its height and hums; the brick it will come out of glows, and arrows run
 * the way it will go. Then it goes, all of that height at once and with no way
 * through, trailing its thread; it knocks home, and the wire falls slack. What
 * is here is the wire, the thread and the drawn shuttle. The modelled one is put
 * together in puppet/layShuttle.ts.
 */
import { clamp, clamp01, wrap } from "../../../shared/math.ts";
import { SHUTTLE } from "../../../sim/tuning.ts";
import type { Shuttle } from "../../../sim/types.ts";
import { mix3 } from "../../engine/colour.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, INK, PALE, RED } from "../../palette.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { EDGE, WALL, drawBarb, drawBracket } from "./ironwork.ts";

const WOOD: Rgb = [0.11, 0.07, 0.046];
/** How long the wire takes to shoot across, and to fall away afterwards. */
const WHIP = 0.13;
const SLACK = 0.85;
/** Spikes along it, to a side. */
const SPIKES = 5;

export interface Flight {
  readonly id: number;
  y: number;
  dir: -1 | 1;
  x: number;
  wait: number;
  /** How long it waited altogether, and how long it has been here. */
  full: number;
  age: number;
  /** Since it struck the far wall, and since the game let it go. Below zero until then. */
  struck: number;
  left: number;
  modelled: boolean;
}

/** Where a thorn on it is rooted, which way it points and how long it is, all in the shaft's own units. */
export type Spike = (x: number, y: number, a: number, len: number, end: boolean) => void;

/** How near it is to going: 0 as the wire appears, 1 as it goes and after. */
export const ready = (f: Flight): number => (f.wait > 0 ? clamp01(1 - f.wait / Math.max(0.01, f.full)) : 1);
export const off = (f: Flight): boolean => f.wait <= 0;
/** It shakes the brackets when it strikes home. */
export const jolt = (f: Flight): number => (f.struck < 0 ? 0 : Math.sin(f.struck * 70) * 0.12 * Math.exp(-f.struck * 7));

export function spikes(f: Flight, each: Spike): void {
  const half = SHUTTLE.HALF_LENGTH;
  const high = SHUTTLE.HALF_HEIGHT;
  const root = high * 0.28;
  for (let i = 0; i < SPIKES; i++) {
    const u = ((i + 0.5) / SPIKES) * 2 - 1;
    // Toward its points the wood is thinner, and the spikes go in closer.
    const at = root * Math.min(1, (1 - Math.abs(u)) * 1.6 + 0.45);
    for (const o of [-1, 1]) each(f.x + u * half * 0.78, f.y + o * at, o * 1.5708 + f.dir * o * 0.2, high - at, false);
  }
  for (const d of [-1, 1]) each(f.x + d * (half - 0.5), f.y, d > 0 ? 0 : Math.PI, 0.5, true);
}

export class ShuttleLife {
  /** There are real ones for those that come from now on. */
  modelled = false;
  private readonly now: Senses;
  /** Those the game has let go of, whose wires are still falling. */
  private readonly spent: Flight[] = [];
  private readonly minds = new Memories((s: Shuttle): Flight => ({
    id: s.id, y: s.y, dir: s.dir, x: s.x, wait: s.wait, full: Math.max(0.01, s.wait), age: 0, struck: -1, left: -1, modelled: this.modelled
  }), (f) => {
    f.left = 0;
    this.spent.push(f);
  });
  private readonly here: Flight[] = [];
  /** How far the shaft was from where the game has it, the last time a picture was taken. */
  private lag = 0;

  constructor(now: Senses) {
    this.now = now;
  }
  clear(): void {
    this.minds.clear();
    this.spent.length = this.here.length = 0;
  }
  unmodel(): void {
    this.modelled = false;
    this.clear();
  }
  /** Where the modelled pieces must go, which hang from what goes past with the walls, for it does not. */
  get sink(): number {
    return -this.lag;
  }

  update(shuttles: readonly Shuttle[]): void {
    const { dt } = this.now;
    this.here.length = 0;
    this.minds.update(shuttles, (s, f) => {
      f.x = s.x;
      f.y = s.y;
      f.wait = s.wait;
      f.age += dt;
      if (f.struck >= 0) f.struck += dt;
      else if (off(f) && f.x * f.dir + SHUTTLE.HALF_LENGTH >= WALL) {
        f.struck = 0;
        this.now.shake(0.18);
      }
      this.here.push(f);
    });
    for (let i = this.spent.length - 1; i >= 0; i--) {
      const f = this.spent[i] as Flight;
      f.age += dt;
      f.left += dt;
      if (f.struck >= 0) f.struck += dt;
      if (f.left > SLACK) this.spent.splice(i, 1);
    }
  }

  /** Every wire that shows, the live ones and the falling. */
  each(view: View, show: (f: Flight, gone: number) => void): void {
    for (const f of this.here) if (view.shows(f.y, 2)) show(f, 0);
    for (const f of this.spent) if (view.shows(f.y, 3)) show(f, clamp01(f.left / SLACK));
  }

  /** The wire, what it says, and, where there is no real one, the shuttle. */
  draw(s: ShapeBatch, view: View): void {
    const was = s.offsetY;
    this.lag = was;
    s.offsetY = 0;
    this.each(view, (f, gone) => {
      drawBand(s, f, gone);
      drawMouth(s, f, gone);
      drawThread(s, f, gone);
      drawWire(s, f, gone);
      drawArrows(s, f, gone);
      if (f.modelled) return;
      for (const side of [-1, 1]) if (gone < 0.5) drawBracket(s, side, f.y + jolt(f) * (side === f.dir ? 1 : 0));
      if (off(f) && !gone) drawBody(s, f);
    });
    s.offsetY = was;
  }
  /** Over the real ones: the heat in the spikes, the rush of it, and what flies when it strikes. */
  drawOver(s: ShapeBatch, view: View): void {
    const was = s.offsetY;
    s.offsetY = 0;
    this.each(view, (f, gone) => {
      if (off(f) && !gone) {
        if (f.modelled) {
          spikes(f, (x, y, a, len) => {
            const tx = x + Math.cos(a) * len;
            const ty = y + Math.sin(a) * len;
            if (!inside(tx)) return;
            s.ball(tx, ty, 0.03, RED, 0, 0, 0.9);
            s.glow(tx, ty, 0.17, RED, 0.35);
          });
        }
        drawRush(s, f);
      }
      drawStrike(s, f);
      if (!gone) drawWarning(s, f);
    });
    s.offsetY = was;
  }
}

const inside = (x: number): boolean => Math.abs(x) < WALL - 0.05;
const within = (x: number): number => clamp(x, -WALL, WALL);

/** All of this height: a flush of red from wall to wall that comes up as it gets ready. */
function drawBand(s: ShapeBatch, f: Flight, gone: number): void {
  const a = (0.04 + 0.07 * ready(f) * ready(f)) * (1 - gone);
  s.glowLine(-WALL, f.y, WALL, f.y, SHUTTLE.HALF_HEIGHT * 1.7, SHUTTLE.HALF_HEIGHT * 1.7, RED, a);
  // Its two edges, faint, so that you can see how much of the shaft it wants.
  if (gone || off(f)) return;
  for (const o of [-1, 1]) {
    const y = f.y + o * SHUTTLE.HALF_HEIGHT;
    for (let x = -WALL + 0.4; x < WALL - 0.4; x += 1.1) s.line(x, y, x + 0.45, y, 0.022, 0.022, RED, 0.12 + 0.4 * ready(f), 0.5);
  }
}

/** Where the wire is, `k` of the way from the wall it comes out of. */
function wireAt(f: Flight, k: number, gone: number): number {
  const p = ready(f);
  const snapped = Math.exp(-Math.max(0, f.age - WHIP) * 9);
  const loose = off(f) ? 0.25 : 1;
  const hum = (0.015 + 0.19 * p * p) * loose + 0.3 * snapped;
  const shake = Math.sin(k * Math.PI * 7) * Math.sin(f.age * (52 + 34 * p)) * hum * Math.sin(k * Math.PI);
  return f.y + shake * (1 - gone) - 4 * k * (1 - k) * gone * gone * 2.2 + jolt(f) * k * k;
}

/** Red, taut and humming. A cord with a twist in it and hardly any light of its own: nothing like a beam, which has a way past it. */
function drawWire(s: ShapeBatch, f: Flight, gone: number): void {
  const p = ready(f);
  const reach = clamp01(f.age / WHIP);
  const alpha = (1 - gone) * (1 - gone * 0.5);
  const red = mix3(RED, INK, 0.12 + 0.8 * gone);
  const from = -f.dir * WALL;
  const n = 40;
  let px = from;
  let py = wireAt(f, 0, gone);
  for (let i = 1; i <= n; i++) {
    const k = (i / n) * reach;
    const x = from + f.dir * 2 * WALL * k;
    const y = wireAt(f, k, gone);
    // Ink round it, so that it shows on the palest wall.
    s.line(px, py, x, y, 0.105, 0.105, INK, 0.9 * alpha);
    s.line(px, py, x, y, 0.058, 0.058, red, alpha);
    // The twist of it.
    s.line(px, py - 0.05, px + (x - px) * 0.45, py + 0.05 + (y - py) * 0.45, 0.017, 0.017, INK, 0.7 * alpha);
    if (!gone) s.glowLine(px, py, x, y, 0.2, 0.2, RED, 0.04 + 0.1 * p * p);
    px = x;
    py = y;
  }
  // Too quick to see: the two places it is going between.
  if (gone || off(f)) return;
  const wide = 0.07 + 0.26 * p * p;
  for (const o of [-1, 1]) {
    for (let i = 0; i < n; i += 2) {
      const [a, b] = [i / n, (i + 2) / n];
      if (b > reach) break;
      s.line(from + f.dir * 2 * WALL * a, f.y + o * wide * Math.sin(a * Math.PI), from + f.dir * 2 * WALL * b, f.y + o * wide * Math.sin(b * Math.PI), 0.024, 0.024, red, 0.2 + 0.4 * p);
    }
  }
}

/** Which side it comes from: a slot in the brick that glows and spits grit. */
function drawMouth(s: ShapeBatch, f: Flight, gone: number): void {
  if (gone) return;
  const p = ready(f);
  const x = -f.dir * (WALL - 0.04);
  const hot = off(f) ? Math.exp(f.wait * 5) : p;
  s.glow(x, f.y, 0.8 + 1.8 * hot, RED, 0.2 + 0.4 * hot);
  if (off(f)) return;
  // The shuttle stirring behind it.
  for (let i = 0; i < 9; i++) {
    const k = wrap(f.age * (1.4 + 2.4 * p) + i * 0.37, 1);
    const a = Math.sin(i * 7.3) * 1.2;
    const far = k * (0.6 + 1.6 * p);
    s.ball(x + f.dir * Math.cos(a) * far, f.y + Math.sin(a) * far * 0.8 - k * k * 0.6, 0.06 * (1 - k) + 0.015, EDGE, 0.8, 0.2, 0.35, 0.4 + 0.6 * p * (1 - k));
  }
}

/** Over the brackets: the slot itself, hot, and three great arrowheads beside it that light one after the next. */
function drawWarning(s: ShapeBatch, f: Flight): void {
  if (off(f)) return;
  const p = ready(f);
  const high = SHUTTLE.HALF_HEIGHT;
  const x = -f.dir * (WALL - 0.08);
  const shudder = Math.sin(f.age * 61) * 0.07 * p * p;
  s.limb(x, f.y - high + shudder, x, f.y + high + shudder, 0.14, 0.14, INK, 0.6, 0.1);
  s.line(x, f.y - high * 0.85 + shudder, x, f.y + high * 0.85 + shudder, 0.07, 0.07, mix3(RED, PALE, 0.3 * p), 0.6 + 0.4 * p, 0.6);
  const beat = wrap(f.age * (2 + 4 * p), 1) * 4;
  for (let i = 0; i < 3; i++) {
    const at = x + f.dir * (0.85 + i * 0.62) + shudder;
    const lit = clamp01(1 - Math.abs(beat - i - 0.5));
    const tall = high * (0.95 + 0.12 * lit);
    for (const o of [-1, 1]) {
      s.line(at - f.dir * 0.42, f.y + o * tall, at, f.y, 0.13, 0.11, INK, 0.85);
      s.line(at - f.dir * 0.42, f.y + o * tall, at, f.y, 0.075, 0.06, mix3(RED, PALE, 0.4 * lit), 0.75 + 0.25 * lit, 0.2 + 0.4 * lit);
    }
  }
}

/** Arrowheads running the way it will go, faster and hotter until it does. */
function drawArrows(s: ShapeBatch, f: Flight, gone: number): void {
  if (gone) return;
  const p = ready(f);
  const gap = 3.2;
  const run = wrap(f.age * (3 + 9 * p), gap);
  const from = -f.dir * WALL;
  for (let d = run + 2.9; d < 2 * WALL - 0.4; d += gap) {
    if (d > (f.age / WHIP) * 2 * WALL) break;
    const x = from + f.dir * d;
    // None behind it: it has been there.
    if (off(f) && (x - f.x) * f.dir < SHUTTLE.HALF_LENGTH) continue;
    const y = wireAt(f, d / (2 * WALL), 0);
    for (const o of [-1, 1]) {
      s.line(x - f.dir * 0.3, y + o * 0.3, x, y, 0.09, 0.075, INK, 0.75);
      s.line(x - f.dir * 0.3, y + o * 0.3, x, y, 0.045, 0.035, RED, 0.6 + 0.4 * p);
    }
  }
}

/** Her thread, paid out behind it. */
function drawThread(s: ShapeBatch, f: Flight, gone: number): void {
  if (!off(f)) return;
  const from = -f.dir * WALL;
  const to = gone ? f.dir * WALL : within(f.x - f.dir * SHUTTLE.HALF_LENGTH * 0.9);
  const long = (to - from) * f.dir;
  if (long <= 0) return;
  const n = Math.max(2, Math.ceil(long / 0.55));
  let px = from;
  let py = f.y - 0.2;
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    const x = from + (to - from) * k;
    const wave = Math.sin(x * 2.1 - f.age * 9) * 0.16 * (1 - k * 0.8) * Math.sin(Math.min(1, k * 4) * 1.57);
    const y = f.y - 0.2 * (1 - k) + wave - Math.sin(k * Math.PI) * (0.25 + 1.6 * gone * gone);
    s.line(px, py, x, y, 0.035, 0.035, BONE, 0.95 * (1 - gone));
    px = x;
    py = y;
  }
}

/** The air it drags. */
function drawRush(s: ShapeBatch, f: Flight): void {
  const tail = f.x - f.dir * SHUTTLE.HALF_LENGTH;
  for (let i = 0; i < 4; i++) {
    const y = f.y + (i - 1.5) * SHUTTLE.HALF_HEIGHT * 0.55;
    const start = tail - f.dir * (0.2 + wrap(f.age * 7 + i * 0.3, 0.6));
    const end = start - f.dir * (1.4 + (i % 2) * 0.9);
    if (inside(start)) s.line(start, y, within(end), y, 0.03, 0.008, i % 2 ? PALE : RED, 0.55, 0.6, 0);
  }
}

/** Home: a flash on the brick and splinters thrown back. */
function drawStrike(s: ShapeBatch, f: Flight): void {
  const t = f.struck;
  if (t < 0 || t > 0.5) return;
  const x = f.dir * (WALL - 0.1);
  const k = t / 0.5;
  s.glow(x, f.y, 1 + 2.4 * k, PALE, 0.6 * (1 - k) * (1 - k));
  for (let i = 0; i < 9; i++) {
    const a = (f.dir > 0 ? Math.PI : 0) + (i - 4) * 0.34;
    const l = 0.3 + 2.4 * k * (0.6 + ((i * 7) % 5) * 0.12);
    const drop = k * k * 1.2;
    s.line(x + Math.cos(a) * l * 0.55, f.y + Math.sin(a) * l * 0.55 - drop, x + Math.cos(a) * l, f.y + Math.sin(a) * l - drop, 0.05, 0.012, i % 3 ? PALE : RED, 1 - k, 0.7);
  }
}

/** The drawn one, for machines that cannot carry the other. Nothing of it shows past the brick. */
function drawBody(s: ShapeBatch, f: Flight): void {
  const half = SHUTTLE.HALF_LENGTH;
  const fat = SHUTTLE.HALF_HEIGHT * 0.52;
  const limb = (u0: number, u1: number, r0: number, r1: number, c: Rgb, rim = 1, gloss = 0.5, v = 0): void => {
    const [a, b] = [f.x + u0 * half, f.x + u1 * half];
    if (within(a) !== within(b)) s.limb(within(a), f.y + v, within(b), f.y + v, r0, r1, c, rim, gloss);
  };
  for (const u of [-0.5, 0.5]) if (inside(f.x + u * half)) s.shade(f.x + u * half, f.y, 1.4, 0.45);
  limb(-0.55, 0.55, fat, fat, WOOD);
  for (const d of [-1, 1]) limb(d * 0.5, d * 0.97, fat, 0.06, WOOD);
  // The hollow, and the pirn in it.
  limb(-0.48, 0.48, fat * 0.7, fat * 0.7, [0.02, 0.016, 0.014], 0.1, 0);
  if (inside(f.x - half * 0.42) && inside(f.x + half * 0.42)) s.spool(f.x - half * 0.42, f.y, f.x + half * 0.42, f.y, fat * 0.62, BONE, f.age * 14, 0, 0, 0);
  for (const d of [-1, 1]) limb(d * 0.56, d * 0.6, fat * 1.04, fat * 0.98, [0.14, 0.14, 0.16], 1.2, 0.9);
  spikes(f, (x, y, a, len, end) => {
    if (inside(x + Math.cos(a) * len) && inside(x)) drawBarb(s, x, y, a, len, end ? 1 : 0.6);
  });
}
