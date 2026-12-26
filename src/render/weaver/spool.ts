/**
 * The spool she carries for an abdomen. It winds her up her own line: every unit
 * of shaft is a unit of silk on the spool, so how fast it turns is how fast she
 * climbs.
 */
import { clamp, damp, distance } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, NIB } from "../palette.ts";
import { UNDERSIDE } from "../props/wreckage/pinned.ts";
import { LEG_COUNT, SPOOL_LENGTH, isHung, isPulling, tiredness, turnBetween } from "./anatomy.ts";
import type { Dragline } from "./dragline.ts";
import { LooseEnd } from "./looseEnd.ts";
import type { Posture } from "./posture.ts";

const RADIUS = 2.3;
/** How far over her waist the silk on it comes, with nothing pressing on it. */
const STANDS = 5.9;
const NEEDLE: Rgb = [0.42, 0.42, 0.4];
const SILK = mix3([0, 0, 0], BONE, 0.8);
/** Her fingers, across the end of it: where each begins, how long it is, and how thick. No two are a pair. */
const FINGERS = [[-1.55, 0.86, 0.14], [-0.8, 1.1, 0.17], [0.05, 0.94, 0.15], [0.75, 1.16, 0.165], [1.5, 0.8, 0.13]] as const;

/** How wide it is at `u` of the way from the waist to the tip. */
const girth = (u: number): number => Math.pow(u, 0.66) * Math.pow(1 - u, 0.6) * 1.9;

export class Spool {
  /** Where it points: 0 is straight up. */
  private angle = 0;
  private angleV = 0;
  private squash = 0;
  private spin = 0;
  private spinV = 0;
  private lastVx = 0;
  private lastFlinch = 0;
  private readonly loose = new LooseEnd();
  /** 1 while it streams up over her, as she falls. */
  private thrown = 0;

  update(sim: Sim, posture: Posture, line: Dragline, t: number, dt: number): void {
    const w = sim.weaver;
    const { mode } = w;
    const hung = isHung(mode);
    const pulling = isPulling(sim);
    const heave = pulling ? 1 + 0.55 * Math.sin(w.stride * Math.PI * 4) : 1;
    const turning = hung ? 0 : mode === "sleep" ? 0.12 * Math.sin(t * 0.5) : clamp(((sim.scrollV + posture.vy) * heave) / 1.15, -34, 34);
    this.spinV += (turning - this.spinV) * damp(mode === "drop" || mode === "climbBack" ? 40 : 14, dt);
    this.spin += this.spinV * dt;
    line.slack += ((mode === "drop" ? 1 : 0) - line.slack) * damp(mode === "drop" ? 26 : 16, dt);
    if (w.flinch > this.lastFlinch + 0.2) line.ring = Math.max(line.ring, 0.4);
    this.lastFlinch = w.flinch;

    // It hangs from the line; the rest of her moves about below it.
    const push = clamp((w.vx - this.lastVx) / Math.max(dt, 1e-3), -160, 160);
    this.lastVx = w.vx;
    const wind = sim.windingUp;
    const target = hung ? posture.roll : wind === "spit" ? -w.tilt * 0.9 : w.x * 0.012 + w.tilt * 0.22 - posture.sway.at * 0.12;
    const pump = mode === "bitten" ? Math.sin(t * 13) * 60 : 0;
    this.angleV += (turnBetween(this.angle, target) * (hung ? 40 : 60) + push * 0.06 + pump * 0.2 - this.angleV * (hung ? 3 : 7)) * dt;
    this.angle += this.angleV * dt;
    const press = wind === "spit" ? 0.28 : mode === "dropWindup" ? 0.42 : mode === "dropped" ? 0.22 * Math.exp(-w.modeTime * 5)
      : mode === "drop" ? -0.3 : mode === "braced" || mode === "heaves" || mode === "leans" ? pressed(sim, posture) : pulling ? -0.05 + 0.07 * Math.sin(w.stride * Math.PI * 4) : 0;
    this.loose.update(posture.moved.x, posture.vy, dt);
    this.thrown += ((sim.phase === "fall" ? 1 : clamp(-posture.vy / 24, 0, 1)) - this.thrown) * damp(12, dt);
    this.squash += (press - this.squash) * damp(mode === "drop" ? 20 : 9, dt);
  }

  /** The spinnerets: where her line begins. */
  tip(posture: Posture): [number, number] {
    const [x, y] = posture.onBody(0, -0.9);
    const length = SPOOL_LENGTH * (1 - this.squash * 0.4);
    return [x - Math.sin(this.angle) * length, y + Math.cos(this.angle) * length];
  }

  /** `open` is how far she has uncurled, `gold` how open she is to being hurt. */
  draw(s: ShapeBatch, sim: Sim, posture: Posture, open: number, gold: number, hanging: boolean, low: Rgb, t: number): void {
    const tired = tiredness(sim);
    const breath = Math.sin(t * (sim.weaver.mode === "sleep" ? 1.3 : 2.6 + tired * 2)) * (0.02 + 0.02 * tired);
    const [bx, by] = posture.onBody(0, -0.9);
    const [tx, ty] = this.tip(posture);
    const d = distance(tx - bx, ty - by) || 1;
    const ux = (tx - bx) / d;
    const uy = (ty - by) / d;
    const wear = 1 - sim.legsLeft / LEG_COUNT;
    s.shade((bx + tx) / 2, (by + ty) / 2, 3.3, 0.5);
    s.plate(...posture.onBody(0, -0.3), bx, by, 0.36, 0.28, low, 1, 0.3);
    const radius = (RADIUS + this.squash * 0.8) * (1 + breath) * (0.8 + 0.2 * open);
    s.spool(bx, by, tx, ty, radius, BONE, this.spin, gold, wear * 0.72 - 0.05, sim.larva.tension);
    if (hanging) this.drawNewTurns(s, bx, by, tx, ty, ux, uy, d, radius);
    // Where the wound part ends, on the edge of her.
    const u = 0.32 + wear * 0.42;
    const edge = radius * girth(u) * 0.98;
    this.loose.draw(s, bx + ux * d * u - uy * edge, by + uy * d * u + ux * edge, 1.3 + wear * 2.4, -1, this.thrown);
    this.drawSpinnerets(s, tx, ty, ux, uy, low);
    if (gold > 0.02) s.glow((bx + tx) / 2, (by + ty) / 2, 3.4, GOLD, gold * 0.16);
  }

  /** The turn going on at the top of it, from the line she hangs by. */
  private drawNewTurns(s: ShapeBatch, bx: number, by: number, tx: number, ty: number, ux: number, uy: number, d: number, radius: number): void {
    const n = 22;
    const pts: [number, number, number][] = [[tx, ty, 1]];
    for (let i = 1; i <= n; i++) {
      const u = 1 - i * 0.013;
      const a = i * 0.42 - this.spin;
      // Round the bare end of what it is wound on, then down on to the silk.
      const r = radius * girth(u) * Math.sin(a) * (u > 0.89 ? 0.85 : 1.02);
      pts.push([bx + ux * d * u - uy * r, by + uy * d * u + ux * r, clamp(Math.cos(a) * 6 + 1, 0, 1) * Math.min(1, (n - i) / 3)]);
    }
    drawThread(s, pts, 0.036, SILK, 0.06);
  }

  /** Little turned fingers with a bone needle in each, kneading the line in. */
  private drawSpinnerets(s: ShapeBatch, tx: number, ty: number, ux: number, uy: number, low: Rgb): void {
    FINGERS.forEach(([o, long, thick], i) => {
      const at = (along: number, across: number): [number, number] => [tx + ux * along - uy * across, ty + uy * along + ux * across];
      const beat = this.spin * 1.5 + i * 2.3;
      const reach = 0.1 * Math.sin(beat);
      const side = o * 0.2;
      const knuckle = at(long * 0.2 + reach, side * 1.75 + 0.05 * Math.cos(beat));
      const wrist = at(long * 0.55 + reach, side * 0.95);
      const point = at(long * 0.98 + reach * 1.4, side * 0.1);
      s.line(...wrist, ...point, 0.082, 0.04, NIB, 1);
      s.line(...wrist, ...point, 0.05, 0.012, NEEDLE, 1);
      s.plate(...at(-0.42, side * 1.1), ...knuckle, thick * 0.8, thick * 0.68, low, 0, 0, 0.3);
      s.plate(...knuckle, ...wrist, thick * 0.95, thick * 0.5, low, 0, 0, 0.55);
    });
  }
}

/** What the lift leaves room for, between her waist and the underside of it. */
function pressed({ lift }: Sim, posture: Posture): number {
  if (!lift) return 0;
  const [, waist] = posture.onBody(0, -0.9);
  return clamp((1 - (lift.y - UNDERSIDE - waist) / STANDS) / 0.4, 0, 0.95);
}

/** A thread with an ink edge to it, heavier underneath. Each point has how much of it is on this side. */
function drawThread(s: ShapeBatch, pts: readonly (readonly [number, number, number])[], w: number, c: Rgb, under: number): void {
  for (const ink of [true, false]) {
    for (let i = 1; i < pts.length; i++) {
      const [px, py, was] = pts[i - 1] as readonly [number, number, number];
      const [x, y, is] = pts[i] as readonly [number, number, number];
      const seen = Math.min(was, is);
      if (seen <= 0) continue;
      // Pressed on harder at one place than the next.
      const own = 0.82 + 0.36 * Math.abs(Math.sin(i * 1.9));
      if (ink) s.line(px, py - under * 0.4, x, y - under * 0.4, w * own + 0.035, w * own + 0.035, NIB, 0.95 * seen);
      else s.line(px, py, x, y, w * own, w * own, c, seen);
    }
  }
}
