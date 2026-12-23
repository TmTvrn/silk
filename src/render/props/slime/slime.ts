/** What it leaves on the brick: a skin with a life of its own, slowly on its way down. */
import { retain } from "../../../shared/lists.ts";
import { clamp, clamp01, ease, vary } from "../../../shared/math.ts";
import { ARENA, SLIME } from "../../../sim/tuning.ts";
import type { SlimePatch } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { PALE, WET } from "../../palette.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { Spring } from "../spring.ts";
import { pull, spring } from "../spring.ts";
import type { View } from "../view.ts";

const WALL = ARENA.HALF_WIDTH;
const BUBBLES = 4;
/** Seconds at the end in which it dries up. */
const DRYING = 0.5;

/** One patch of it. */
class Skin {
  clock: number;
  /** How far it is pulled out toward you, where, and how it shivers. */
  readonly pucker: Spring = spring();
  readonly shiver: Spring = spring();
  at = 0;

  constructor(p: SlimePatch) {
    this.clock = vary(p.id, 9) * 10;
    // It has just hit the wall.
    this.shiver.v = 9;
  }

  update(p: SlimePatch, now: Senses): void {
    const { dt } = now;
    this.clock += dt;
    const off = WALL - Math.abs(now.youX);
    const near = p.side * now.youX > 0 && off < 2.4 && Math.abs(now.youY - p.y) < SLIME.PATCH_RADIUS + 0.5;
    if (near) this.at = clamp(now.youY - p.y, -0.8, 0.8);
    this.shiver.v += now.jolt * 5;
    pull(this.pucker, near ? 0.35 + clamp01((off - 0.6) / 1.6) : 0, near ? 160 : 210, near ? 20 : 7, dt);
    pull(this.shiver, 0, 190, 5, dt);
  }
}

/** A string of it that has let go of you and not yet found the wall. */
interface Strand {
  x: number;
  y: number;
  vx: number;
  vy: number;
  side: number;
  root: number;
  age: number;
}

export class SlimeLife {
  private strands: Strand[] = [];
  private readonly now: Senses;
  private readonly skins = new Memories((p: SlimePatch) => new Skin(p));

  constructor(now: Senses) {
    this.now = now;
  }
  clear(): void {
    this.skins.clear();
    this.strands.length = 0;
  }

  /** You have torn yourself out of it, at (x, y). */
  tear(x: number, y: number): void {
    const side = x < 0 ? -1 : 1;
    if (WALL - Math.abs(x) > 3) return;
    for (let i = 0; i < 6; i++) this.strands.push({ x: x + side * 0.2, y: y + 0.4 - i * 0.26, vx: -side * (3 + Math.random() * 5), vy: Math.random() * 4 - 1, side, root: y + Math.sin(i * 2.4) * 0.8, age: 0 });
  }

  update(patches: readonly SlimePatch[], scrollSpeed: number): void {
    const { dt } = this.now;
    this.skins.update(patches, (p, skin) => {
      skin.update(p, this.now);
    });
    for (const f of this.strands) {
      f.age += dt;
      f.root -= scrollSpeed * dt;
      // Out a little further with you, and then home, hard.
      f.vx += (f.side * WALL - f.x) * 240 * dt * ease(f.age * 6);
      f.vy += ((f.root - 0.35 - f.y) * 60 - f.vy * 6) * dt;
      f.x += f.vx * dt;
      f.y += (f.vy - scrollSpeed) * dt;
    }
    retain(this.strands, (f) => f.x * f.side < WALL && f.age < 0.7);
  }

  draw(s: ShapeBatch, patches: readonly SlimePatch[], view: View): void {
    for (const p of patches) if (view.shows(p.y, 4)) drawSkin(s, p, this.skins.of(p));
    for (const f of this.strands) {
      const mx = (f.x + f.side * WALL) / 2;
      const my = (f.y + f.root) / 2 - 0.12;
      s.limb(f.side * WALL, f.root, mx, my, 0.16, 0.05, WET, 0.6, 1.2, 0.05, 0.9);
      s.limb(mx, my, f.x, f.y, 0.05, 0.085, WET, 0.6, 1.2, 0.05, 0.9);
    }
  }
}

function drawSkin(s: ShapeBatch, p: SlimePatch, m: Skin): void {
  const wall = p.side * WALL;
  const into = -p.side;
  const dry = clamp01((p.age - SLIME.PATCH_LIFETIME + DRYING) / DRYING);
  const grow = Math.min(1, p.age * 6) * (1 - 0.35 * dry);
  const slump = m.shiver.at * 0.18;
  s.shade(wall, p.y - 0.2, 1.7, 0.4 * (1 - 0.5 * dry));
  s.slime(wall, p.y + slump, into, vary(p.id, 1) * 40, p.age, grow * (1 + m.shiver.at * 0.06), WET);
  if (grow < 0.9) return;

  // Pulled up into a lip where you are in it, or have just left.
  const u = m.pucker.at;
  if (u > 0.04) {
    const y = p.y + m.at;
    for (let i = -1; i <= 1; i++) s.limb(wall, y + i * 0.42, wall + into * u * (0.75 - 0.2 * Math.abs(i)), y + i * 0.22 - u * 0.06, 0.34, 0.07, WET, 0.5, 1.4, 0, 0.75);
  }
  drawDrips(s, p, m, wall, into);
  drawBubbles(s, p, m, wall, into, slump);
  // The wet on it slides as it sags.
  for (let i = 0; i < 3; i++) {
    const y = p.y + slump + 0.42 - i * 0.4 + Math.sin(m.clock * 0.7 + i * 2) * 0.05;
    const x = wall + into * (0.16 + vary(p.id, 20 + i) * 0.3);
    s.limb(x, y, x + into * 0.05, y - 0.16, 0.035, 0.022, PALE, 0, 0, 0.35, 0.55);
  }
}

/** A drop gathers, thinks about it, stretches, and goes. */
function drawDrips(s: ShapeBatch, p: SlimePatch, m: Skin, wall: number, into: number): void {
  for (let i = 0; i < 2; i++) {
    const rate = 0.3 + vary(p.id, 30 + i) * 0.22;
    const turn = m.clock * rate + vary(p.id, 34 + i);
    const k = turn % 1;
    const x = wall + into * (0.22 + 0.5 * vary(p.id + Math.floor(turn), 38 + i));
    const top = p.y - 0.75;
    const hang = 0.35 * clamp01(k / 0.55) + 1.1 * Math.pow(clamp01((k - 0.55) / 0.25), 3);
    if (k < 0.8) {
      s.limb(x, top, x, top - hang, 0.1, 0.035, WET, 0.6, 1.2, 0.03);
      s.ball(x, top - hang, 0.045 + 0.07 * clamp01(k / 0.5), WET, 1, 1.6, 0.08);
    } else {
      const since = (k - 0.8) / rate;
      // What stays behind goes back up, and what does not does not.
      const back = 1.45 * Math.exp(-since * 9);
      s.limb(x, top, x, top - back, 0.1, 0.03, WET, 0.6, 1.2, 0.03);
      const y = top - 1.45 - 4 * since - 21 * since * since;
      s.limb(x, y, x, y + 0.12 + since * 0.7, 0.1, 0.015, WET, 1, 1.6, 0.08, 1 - since * 1.4);
    }
  }
}

/** Something in it is still breathing out. */
function drawBubbles(s: ShapeBatch, p: SlimePatch, m: Skin, wall: number, into: number, slump: number): void {
  for (let i = 0; i < BUBBLES; i++) {
    const turn = m.clock * (0.42 + 0.3 * vary(p.id, 50 + i)) + vary(p.id, 54 + i);
    const k = turn % 1;
    const n = Math.floor(turn) * 7 + i;
    const x = wall + into * (0.08 + 0.36 * vary(p.id + n, 60));
    const y = p.y + slump + (vary(p.id + n, 61) - 0.5) * 0.9 + 0.12 * k;
    const full = 0.07 + 0.13 * vary(p.id + n, 62);
    if (k < 0.86) {
      const r = full * ease(k * 1.3);
      s.ball(x, y, r, WET, 1.1, 1.5, 0.06, 0.55);
      s.ball(x - r * 0.3, y + r * 0.4, r * 0.24, PALE, 0, 0, 0.5, 0.85);
    } else {
      const u = (k - 0.86) / 0.14;
      s.ring(x, y, full * (1 + u * 0.9), 0.02, PALE, 0.35 * (1 - u));
    }
  }
}
