/**
 * What holds her leg together, and so what is left of it: a row of stitches at
 * the knee, and when those have gone another at the hip, one stitch for each
 * point of harm it can take. While you hold on, the ones a throw would tear are
 * drawn up gold and loose; when you hit, they fly off as torn thread.
 */
import { clamp01, damp, vary } from "../../../shared/math.ts";
import { FLOORS, LEG_ORDER } from "../../../sim/floors.ts";
import { chargeOf } from "../../../sim/larva/charge.ts";
import { damageOf } from "../../../sim/larva/fling.ts";
import type { Sim } from "../../../sim/sim.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { GOLD, INK, PALE } from "../../palette.ts";
import { sideOf } from "../anatomy.ts";
import type { Pair } from "../anatomy.ts";

/** Old brass, under the thread: a thing and not a light, so it is darker than gold. */
const BRASS: Rgb = [0.42, 0.23, 0.07];
/** Her thread is greyer than yours. */
const THREAD: Rgb = [0.52, 0.48, 0.42];
/** How far from the joint the first stitch is, and the most there is between two. */
const FIRST = 0.42;
const APART = 0.5;
const LIFE = 0.75;

interface Flyer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  age: number;
}

/** A stitch's place, and the way along the bone there. */
interface Seat {
  x: number;
  y: number;
  ux: number;
  uy: number;
}

/** Stitches in one row on this leg: half of what it can take. */
const rowOf = (leg: number): number => (FLOORS[LEG_ORDER.findIndex((n) => n === leg)]?.legHp ?? 2) / 2;

export class Stitches {
  private leg = -1;
  private hp = 0;
  private hip: Pair = [0, 0];
  private knee: Pair = [0, 0];
  private ankle: Pair = [0, 0];
  private readonly flyers: Flyer[] = [];
  /** How many stitches' room those left have still to close up, after some have gone. */
  private closing = 0;
  /** 1 as the hip's row is first wanted, and dying away. */
  private lit = 0;
  private marks = 0;
  private charge = 0;
  /** How lately the marks changed, 1 to 0. */
  private pop = 0;

  /** Where the leg in play is being drawn this frame. */
  seat(hip: Pair, knee: Pair, ankle: Pair): void {
    this.hip = hip;
    this.knee = knee;
    this.ankle = ankle;
  }

  update(sim: Sim, dt: number): void {
    const leg = sim.targetLeg;
    const { larva: l } = sim;
    if (leg !== this.leg) {
      // The one before went all at once.
      if (this.leg >= 0) this.tear(this.hp, sim.weaver.legHp[this.leg] as number);
      this.leg = leg;
      this.hp = sim.weaver.legHp[leg] as number;
    }
    const hp = sim.weaver.legHp[leg] as number;
    if (hp < this.hp) this.tear(this.hp, hp);
    this.hp = hp;

    const power = l.tension + l.overfill;
    const held = sim.phase === "duel" && sim.act === "fight" && l.state === "cling";
    const marks = held ? damageOf(sim, power) : 0;
    this.pop = marks > this.marks ? 1 : Math.max(0, this.pop - dt * 5);
    this.marks = marks;
    this.charge = held ? chargeOf(power) : 0;
    this.closing *= 1 - damp(9, dt);
    this.lit = Math.max(0, this.lit - dt * 1.4);
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i] as Flyer;
      f.age += dt;
      f.vx *= Math.exp(-1.2 * dt);
      f.vy -= 22 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.angle += f.spin * dt;
      if (f.age > LIFE) this.flyers.splice(i, 1);
    }
  }

  /** From `was` to `now`: each one gone is thrown out from where it sat. */
  private tear(was: number, now: number): void {
    const per = rowOf(this.leg);
    const side = sideOf(this.leg);
    for (let h = was; h > now; h--) {
      const atKnee = h > per;
      const { x, y } = this.at(atKnee, atKnee ? was - h : Math.max(0, Math.min(was, per) - h), per);
      const n = this.flyers.length;
      this.flyers.push({
        x, y, age: 0,
        vx: side * (3 + 7 * vary(n, 1)) + 3 * (vary(n, 2) - 0.5),
        vy: 5 + 8 * vary(n, 3),
        angle: vary(n, 4) * 6,
        spin: (vary(n, 5) - 0.5) * 30
      });
    }
    this.closing = was - now;
    if (was > per && now <= per) {
      this.lit = 1;
      this.closing = 0;
    }
  }

  /** Where the `k`th stitch from the joint sits: along the shin from the knee, or the thigh from the hip. */
  private at(knee: boolean, k: number, per: number): Seat {
    const [ax, ay] = knee ? this.knee : this.hip;
    const [bx, by] = knee ? this.ankle : this.knee;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    const apart = Math.min(APART, (len - FIRST - 0.2) / Math.max(1, per - 1));
    const d = FIRST + k * apart;
    return { x: ax + ux * d, y: ay + uy * d, ux, uy };
  }

  draw(s: ShapeBatch, sim: Sim, t: number): void {
    if (sim.phase !== "duel" || (sim.act !== "fight" && sim.act !== "sleep")) return;
    const hp = this.hp;
    const per = rowOf(this.leg);
    const atKnee = hp > per;
    if (hp > 0) {
      const left = atKnee ? hp - per : hp;
      const lethal = this.marks >= hp;
      if (!atKnee) this.drawBroken(s);
      this.drawRow(s, atKnee, left, per, Math.min(this.marks, left), lethal, t);
      // What the knee cannot take runs on to the hip.
      if (atKnee && this.marks > left) this.drawRow(s, false, Math.min(per, this.marks - left), per, this.marks - left, lethal, t);
      this.drawJoint(s, atKnee ? this.knee : this.hip, lethal, t);
    }
    for (const f of this.flyers) drawFlyer(s, f);
  }

  private drawRow(s: ShapeBatch, atKnee: boolean, count: number, per: number, marked: number, lethal: boolean, t: number): void {
    const flash = atKnee ? 0 : this.lit;
    for (let k = 0; k < count; k++) {
      const { x, y, ux, uy } = this.at(atKnee, k + this.closing, per);
      const nx = -uy;
      const ny = ux;
      if (k >= marked) {
        // Sewn by hand, so none of them lies quite square. Quiet until they are wanted.
        const h = 0.27 + 0.1 * flash;
        const skew = 0.09 + 0.05 * Math.sin(k * 7.3);
        const [hx, hy] = [nx * h + ux * skew, ny * h + uy * skew];
        s.line(x - hx, y - hy, x + hx, y + hy, 0.085, 0.085, INK, 0.95);
        s.line(x - hx * 0.86, y - hy * 0.86, x + hx * 0.86, y + hy * 0.86, 0.042, 0.042, flash > 0.05 ? PALE : THREAD, 1, flash);
        continue;
      }
      // Drawn up off the bone, ready to be pulled: longer, lifted to a point, and gold.
      const h = 0.4 + 0.09 * this.pop;
      const lift = 0.15 + 0.07 * this.pop + (lethal ? 0.06 * Math.sin(t * 34 + k * 2) : 0);
      const tx = x - ux * lift;
      const ty = y - uy * lift;
      for (const o of [-1, 1]) {
        const ex = x + nx * h * o;
        const ey = y + ny * h * o;
        s.line(ex, ey, tx, ty, 0.12, 0.12, INK, 0.95);
        s.line(ex, ey, tx, ty, 0.058, 0.058, GOLD, 1, 0.35);
      }
      s.glow(tx, ty, 0.3 + 0.4 * this.pop, GOLD, 0.12 + 0.45 * this.pop);
    }
  }

  /** The joint catches the light once the line is taut; and when this throw takes all that is left, a ring of it shuts round. */
  private drawJoint(s: ShapeBatch, [x, y]: Pair, lethal: boolean, t: number): void {
    if (this.charge > 0) {
      s.glow(x, y, 0.6 + 0.12 * this.charge, GOLD, 0.3);
      s.ball(x, y, 0.09 + 0.02 * this.pop, PALE, 0, 0, 1.1);
    }
    if (!lethal) return;
    const r = 0.72 + 0.07 * Math.sin(t * 12);
    const joints = 14;
    for (let i = 0; i < joints; i++) {
      const a = (i / joints) * Math.PI * 2 + t * 2;
      const b = a + (Math.PI * 1.4) / joints;
      const [ax, ay, bx, by] = [x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r];
      s.line(ax, ay, bx, by, 0.1, 0.1, INK, 0.85);
      s.line(ax, ay, bx, by, 0.058, 0.058, GOLD, 1, 0.6);
    }
  }

  /** The knee has given: its brass pin is bare, and the ends of the thread hang from it. */
  private drawBroken(s: ShapeBatch): void {
    const [x, y] = this.knee;
    // A slotted screw head, and not round enough or bright enough to be taken for an eye.
    s.ball(x, y, 0.3, INK, 0.2, 0.2);
    s.ball(x, y, 0.23, BRASS, 0.4, 0.5);
    s.line(x - 0.2, y - 0.1, x + 0.2, y + 0.1, 0.045, 0.045, INK, 0.95);
    for (let i = 0; i < 4; i++) {
      const o = (i - 1.5) * 0.17;
      const long = 0.45 + 0.35 * vary(i, 7);
      s.cord(x + o, y - 0.22, x + o * 2.1, y - 0.22 - long, 0.032, 0.008, THREAD, 0.9, 0, 0, 0, 0.8);
    }
    s.glow(x, y, 1.1, GOLD, 0.5 * clamp01(this.lit));
  }
}

/** A stitch torn out: a crooked end of thread, turning over as it goes. */
function drawFlyer(s: ShapeBatch, f: Flyer): void {
  const u = 1 - f.age / LIFE;
  const c = Math.cos(f.angle) * 0.34;
  const n = Math.sin(f.angle) * 0.34;
  const k = Math.min(1, u * 2.5);
  const [mx, my] = [f.x - n * 0.45, f.y + c * 0.45];
  for (const [ax, ay, bx, by] of [[f.x - c, f.y - n, mx, my], [mx, my, f.x + c, f.y + n]] as const) {
    s.line(ax, ay, bx, by, 0.1, 0.1, INK, 0.8 * k);
    s.line(ax, ay, bx, by, 0.062, 0.055, GOLD, k, 0.5);
  }
  // And the tail it drags.
  s.cord(f.x - c, f.y - n, f.x - c - f.vx * 0.045, f.y - n - f.vy * 0.045, 0.04, 0.006, PALE, 0.85 * k, 0.3, 0, 0, 0.6);
  s.glow(f.x, f.y, 0.45, GOLD, 0.3 * k);
}
