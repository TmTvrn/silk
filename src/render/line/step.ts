/**
 * The four steps the line can be in, and what each one looks like. A step
 * arrives all at once, as its note does: it runs up the line from you to her in
 * a tenth of a second, and is told apart by shape before it is by colour.
 *
 *   loose      thin soft bone, and it sags
 *   taut       straight gold
 *   full       twice as thick, humming
 *   past full  white gold, barred with red that grows until it breaks
 */
import { clamp01, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { type Charge, chargeOf } from "../../sim/larva/charge.ts";
import type { Sim } from "../../sim/sim.ts";
import { LINE, SLIME } from "../../sim/tuning.ts";
import { mix3 } from "../engine/colour.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, INK, PALE, RED } from "../palette.ts";
import type { Along } from "./fray.ts";

export interface Look {
  colour: Rgb;
  width: number;
  /** Light of its own, and how much of it lies round the line. */
  self: number;
  glow: number;
  fuzz: number;
}

export const LOOKS: readonly Look[] = [
  { colour: mix3(BONE, INK, 0.12), width: 0.056, self: 0, glow: 0, fuzz: 1.6 },
  { colour: mix3(GOLD, PALE, 0.08), width: 0.054, self: 0.3, glow: 0.07, fuzz: 0.2 },
  { colour: mix3(GOLD, PALE, 0.28), width: 0.118, self: 0.5, glow: 0.12, fuzz: 0.35 },
  { colour: mix3(GOLD, PALE, 0.8), width: 0.13, self: 0.55, glow: 0.14, fuzz: 1 }
];

/** Seconds for a step to get from your end to hers, and before the second run follows it. */
const RUN = 0.1;
const SECOND = 0.07;
/** A step the state shows but nobody announced is believed after this long. */
const UNSAID = 0.05;
/** As far under a step as the line must fall to leave it, as the sim says it (larva/line.ts). */
const SETTLED = 0.05;

export class Steps {
  charge: Charge = 0;
  private before: Charge = 0;
  private age = Infinity;
  private unsaid = 0;

  reset(): void {
    this.charge = this.before = 0;
    this.age = Infinity;
    this.unsaid = 0;
  }

  /** From the "taut", "full" and "over" events, so that it lands with the sound. */
  reach(charge: Charge): void {
    if (charge <= this.charge) return;
    this.before = this.charge;
    this.charge = charge;
    this.age = this.unsaid = 0;
  }

  update(sim: Sim, dt: number): void {
    this.age += dt;
    const power = powerOf(sim);
    const now = chargeOf(power);
    this.unsaid = now > this.charge ? this.unsaid + dt : 0;
    if (this.unsaid > UNSAID) this.reach(now);
    else if (now < this.charge && chargeOf(power + SETTLED) < this.charge) {
      this.before = this.charge = now;
      this.age = Infinity;
    }
  }

  /** The look `u` of the way from her to you: the new one runs up from your end. */
  at(u: number): Charge {
    return this.age >= RUN * (1 - u) ? this.charge : this.before;
  }

  /** How much it swells as a step lands, 1 and dying away. */
  get swell(): number {
    return this.charge > this.before ? Math.exp(-Math.max(0, this.age - RUN) * 13) : 0;
  }

  /** The knot of light going up it, and at full a second on its heels. */
  drawRun(s: ShapeBatch, along: Along): void {
    if (this.charge <= this.before) return;
    const runs = this.charge >= 2 ? 2 : 1;
    for (let n = 0; n < runs; n++) {
      const age = this.age - n * SECOND;
      if (age < 0 || age > RUN * 1.25) continue;
      const u = clamp01(1 - age / RUN);
      const { x, y } = along(u);
      const r = 0.14 + 0.035 * this.charge - 0.04 * n;
      s.glow(x, y, r * 5, GOLD, 0.55);
      s.ball(x, y, r, PALE, 0, 0, 1.4);
      for (let i = 1; i <= 3; i++) {
        const p = along(u + i * 0.035);
        s.glow(p.x, p.y, r * (3 - i * 0.6), PALE, 0.35 - i * 0.08);
      }
    }
  }
}

/** What is in the line, or was in it when you let go, while you are still going on it. */
export function powerOf({ larva: l, act, phase }: Sim): number {
  // On the way down it is your hands that are hot. There is nothing in the line, and it must not look as if there were.
  if (phase === "fall" || act === "finale" || act === "won") return 0;
  if (l.state === "cling") return l.tension + l.overfill;
  return l.state === "fling" || l.state === "soar" ? l.power : 0;
}

/** How near a line past full is to breaking, 0 to 1. */
export const breaking = ({ larva: l }: Sim): number =>
  clamp01(Math.max((l.strainTime / LINE.GRIP_TIME - 0.6) / 0.4, (l.tension + l.overfill - SLIME.OVERFULL) / LINE.EXTRA_POWER * 0.5));

/** Across the line, unit long. */
function across(along: Along, u: number): [Point, number, number] {
  const p = along(u);
  const a = along(u - 0.012);
  const b = along(u + 0.012);
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return [p, -(b.y - a.y) / d, (b.x - a.x) / d];
}

/** Full, it hums: two more of it, either side of where it is, never still. */
export function drawHum(s: ShapeBatch, along: Along, colour: Rgb, t: number): void {
  const n = 26;
  for (const side of [-1, 1]) {
    let from: Point | null = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const [p, nx, ny] = across(along, u);
      const off = side * Math.sin(u * Math.PI) * (0.21 + 0.09 * Math.sin(t * 61 + side)) * (0.75 + 0.25 * Math.sin(u * 19 - t * 47));
      const to = { x: p.x + nx * off, y: p.y + ny * off };
      if (from) s.cord(from.x, from.y, to.x, to.y, 0.026, 0.026, colour, 0.75, 0.45, 0, 0, 0);
      from = to;
    }
  }
}

const BARS = 12;

/** Past full: red bars across it, longer and longer, until it goes. */
export function drawBars(s: ShapeBatch, along: Along, k: number, t: number): void {
  const long = lerp(0.24, 0.52, k);
  for (let i = 0; i < BARS; i++) {
    const [p, nx, ny] = across(along, (i + 0.8) / (BARS + 0.6));
    const beat = long * (1 + 0.14 * k * Math.sin(t * 38 + i * 2.2));
    const [dx, dy] = [nx * beat, ny * beat];
    s.line(p.x - dx * 1.12, p.y - dy * 1.12, p.x + dx * 1.12, p.y + dy * 1.12, 0.115, 0.115, INK, 0.92);
    s.line(p.x - dx, p.y - dy, p.x + dx, p.y + dy, 0.072, 0.072, RED, 1, 0.45);
  }
}
