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
import { BONE, GOLD, PALE } from "../palette.ts";
import { LEG_COUNT, SPOOL_LENGTH, isHung, isPulling, tiredness, turnBetween } from "./anatomy.ts";
import type { Dragline } from "./dragline.ts";
import { LooseEnd } from "./looseEnd.ts";
import type { Posture } from "./posture.ts";

const RADIUS = 2.3;
const BAND = mix3([0, 0, 0], BONE, 0.72);
const SHADOW: Rgb = [0.03, 0.026, 0.03];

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
      : mode === "drop" ? -0.3 : pulling ? -0.05 + 0.07 * Math.sin(w.stride * Math.PI * 4) : 0;
    this.loose.update(posture.moved.x, posture.vy, dt);
    this.thrown += (clamp(-posture.vy / 24, 0, 1) - this.thrown) * damp(12, dt);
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
    this.drawCrossings(s, bx, by, ux, uy, d, radius, wear);
    if (hanging) this.drawNewTurns(s, bx, by, tx, ty, ux, uy, d, radius);
    // Where the wound part ends, on the edge of her.
    const u = 0.32 + wear * 0.42;
    const edge = radius * Math.pow(u, 0.66) * Math.pow(1 - u, 0.6) * 1.86;
    this.loose.draw(s, bx + ux * d * u - uy * edge, by + uy * d * u + ux * edge, 1.3 + wear * 2.4, -1, this.thrown);
    this.drawSpinnerets(s, tx, ty, ux, uy, low);
    if (gold > 0.02) s.glow((bx + tx) / 2, (by + ty) / 2, 3.4, GOLD, gold * 0.16);
  }

  /** Two bands laid over the rest the other way, each with its shadow under it. They go round as it goes round. */
  private drawCrossings(s: ShapeBatch, bx: number, by: number, ux: number, uy: number, d: number, radius: number, wear: number): void {
    const from = 0.24 + wear * 0.5;
    for (const j of [0, 1]) {
      let qx = 0;
      let qy = 0;
      let was = 0;
      for (let i = 0; i <= 8; i++) {
        const u = from + (0.9 - from) * (i / 8);
        const a = this.spin * 0.5 + j * Math.PI + i * 0.36;
        const near = Math.cos(a);
        const r = radius * Math.pow(u, 0.66) * Math.pow(1 - u, 0.6) * 1.9 * Math.sin(a) * 0.96;
        const x = bx + ux * d * u - uy * r;
        const y = by + uy * d * u + ux * r;
        const seen = clamp(Math.min(near, was) * 3, 0, 1);
        if (i > 0 && seen > 0) {
          s.line(qx + 0.05, qy - 0.1, x + 0.05, y - 0.1, 0.1, 0.1, SHADOW, 0.34 * seen);
          s.line(qx, qy, x, y, 0.062, 0.062, BAND, 0.8 * seen);
        }
        was = near;
        qx = x;
        qy = y;
      }
    }
  }

  /** The turns going on at the top of it, from the line she hangs by. */
  private drawNewTurns(s: ShapeBatch, bx: number, by: number, tx: number, ty: number, ux: number, uy: number, d: number, radius: number): void {
    const silk = mix3(BONE, PALE, 0.4);
    for (let j = 0; j < 3; j++) {
      let qx = tx;
      let qy = ty;
      let front = true;
      for (let i = 1; i <= 7; i++) {
        const u = 1 - i * 0.042;
        const a = this.spin + j * 2.094 + i * 0.5;
        const r = radius * Math.pow(u, 0.66) * Math.pow(1 - u, 0.6) * 1.9 * Math.sin(a) * 0.98;
        const x = bx + ux * d * u - uy * r;
        const y = by + uy * d * u + ux * r;
        const near = Math.cos(a) > -0.1;
        if (near && front) {
          s.line(qx + 0.03, qy - 0.08, x + 0.03, y - 0.08, 0.07, 0.07, SHADOW, 0.4);
          s.line(qx, qy, x, y, 0.045, 0.045, silk, 0.85);
        }
        front = near;
        qx = x;
        qy = y;
      }
    }
  }

  /** Kneading the line in. */
  private drawSpinnerets(s: ShapeBatch, tx: number, ty: number, ux: number, uy: number, low: Rgb): void {
    for (const o of [-1.4, -0.5, 0.5, 1.4]) {
      const v = o * 0.15;
      const k = 0.1 * Math.sin(this.spin * 1.5 + o * 2);
      const mx = tx + ux * (0.16 + k) - uy * v * 1.7;
      const my = ty + uy * (0.16 + k) + ux * v * 1.7;
      s.plate(tx - ux * 0.42 - uy * v * 1.5, ty - uy * 0.42 + ux * v * 1.5, mx, my, 0.17, 0.11, low, 0.5, 0.4);
      s.plate(mx, my, tx + ux * (0.52 + k) - uy * v * 0.55, ty + uy * (0.52 + k) + ux * v * 0.55, 0.11, 0.05, low, 0.5, 0.4);
    }
  }
}
