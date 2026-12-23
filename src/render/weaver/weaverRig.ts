import { damp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { FLOORS, LEG_ORDER } from "../../sim/floors.ts";
import type { Sim } from "../../sim/sim.ts";
import type { WeaverMode } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Pair } from "./anatomy.ts";
import { HIPS, LEG_COUNT, isArm, isHung, isPulling, pairOf, sideOf, tiredness } from "./anatomy.ts";
import { Dragline } from "./dragline.ts";
import { drawHead, drawHips, drawShield } from "./head.ts";
import { bendLeg } from "./legs/bend.ts";
import { drawLeg, drawStump } from "./legs/drawLeg.ts";
import type { Stride } from "./legs/gait.ts";
import { stepLeg } from "./legs/gait.ts";
import { clawOf, goalOf } from "./legs/goals.ts";
import type { Leg } from "./legs/leg.ts";
import { newLeg } from "./legs/leg.ts";
import { SeveredLegs } from "./legs/severedLegs.ts";
import { Palps } from "./palps.ts";
import { Posture } from "./posture.ts";
import { drawSpunThread } from "./spinning.ts";
import { Spool } from "./spool.ts";
import { Temper } from "./temper.ts";

/**
 * The Weaver. She hangs head down from her own line with her silk wound on her
 * back, and climbs by winding herself up it: the spool turns, the last pair of
 * legs feeds it hand over hand, the rest brace across the shaft and haul. As the
 * legs go, the spool does more of the work and the body swings more heavily.
 *
 * This is only the order she moves and is drawn in. Her weight is in posture.ts,
 * her mind in temper.ts, how she walks in legs/, what she hangs from in
 * dragline.ts, and her face in head.ts.
 */
export interface Footfall {
  x: number;
  y: number;
  hard: boolean;
}

export class WeaverRig {
  readonly temper = new Temper();
  readonly legs: readonly Leg[] = Array.from({ length: LEG_COUNT }, (_, i) => newLeg(i));
  /** Feet that have taken hold since somebody last asked. */
  readonly footfalls: Footfall[] = [];
  private readonly posture = new Posture();
  private readonly spool = new Spool();
  private readonly palps = new Palps();
  private readonly line = new Dragline();
  private readonly severed = new SeveredLegs();
  /** 0 curled and asleep, 1 fully braced. */
  private open = 0;
  private t = 0;
  private mode: WeaverMode | null = null;
  private lastStride = 0;
  /** How lately each leg went, and how lately it was cracked, 1 to 0. */
  private readonly stumpGlow: number[] = new Array<number>(LEG_COUNT).fill(0);
  private readonly crackFlash: number[] = new Array<number>(LEG_COUNT).fill(0);

  /** Where your line is held. */
  get mouthHand(): Point {
    return this.palps.grip;
  }

  crack(i: number): void {
    this.crackFlash[i] = 1;
  }
  sever(i: number, dx: number): void {
    const out = sideOf(i);
    this.severed.add(this.legs[i] as Leg, out, dx);
    this.stumpGlow[i] = 1;
    this.line.ring = 1;
    this.posture.jolt(7, out * 9);
  }

  update(sim: Sim, dt: number): void {
    const w = sim.weaver;
    const { posture, temper, spool, line } = this;
    this.t += dt;
    const { t } = this;
    const fresh = posture.track(w, dt);
    if (w.mode !== this.mode) this.enter(sim, this.mode, w.mode);
    this.mode = w.mode;
    this.open += ((w.mode !== "sleep" ? 1 : 0) - this.open) * damp(w.mode === "wake" ? 7 : 4, dt);

    temper.update(sim, dt);
    temper.turnHead(posture, sim, t, dt);
    posture.update(sim, t, dt);
    spool.update(sim, posture, line, t, dt);

    const [x, y] = spool.tip(posture);
    const tip = { x, y };
    if (fresh) line.place(x, y);
    if (isHung(w.mode)) line.part();
    line.update(dt, tip, w.mode === "drop" ? 0 : isPulling(sim) ? 0.75 + 0.25 * Math.sin(w.stride * Math.PI * 4) : 0.35);

    this.walk(sim, tip, dt);
    this.severed.update(dt);
    this.palps.update(sim, posture, temper.jaw(t), t);
  }

  /** What changes the moment she changes her mind. */
  private enter(sim: Sim, was: WeaverMode | null, now: WeaverMode): void {
    const { line, posture } = this;
    if (now === "dropped") {
      line.ring = 1;
      posture.jolt(13);
    } else if (now === "climbBack") line.ring = Math.max(line.ring, 0.5);
    else if (now === "spit") posture.jolt(-6);
    else if (now === "weave") line.ring = 0.5;
    this.temper.enter(sim, was, now);
  }

  private walk(sim: Sim, tip: Point, dt: number): void {
    const w = sim.weaver;
    const { posture, temper, t } = this;
    const pulling = isPulling(sim);
    const crossed = Math.floor(this.lastStride * 2) !== Math.floor(w.stride * 2);
    this.lastStride = w.stride;
    const stride: Stride = {
      dt, x: posture.x, y: posture.y, vx: w.vx, vy: posture.vy, scroll: sim.scroll, scrollV: sim.scrollV,
      half: pulling ? 0.5 / (0.35 + sim.scrollV * 0.095) : 9,
      turn: pulling && crossed ? (w.stride < 0.5 ? 1 : 0) : -1,
      line: this.line, tipY: tip.y, tired: tiredness(sim)
    };
    const size = 0.4 + 0.6 * this.open;
    const hard = w.mode === "wake" || w.mode === "dropped";
    this.legs.forEach((leg, i) => {
      this.stumpGlow[i] = Math.max(0, (this.stumpGlow[i] as number) - dt * 0.25);
      this.crackFlash[i] = Math.max(0, (this.crackFlash[i] as number) - dt * 2.2);
      const side = sideOf(i);
      const pair = pairOf(i);
      const [hx, hy] = HIPS[pair] as Pair;
      leg.hip = posture.onBody(side * hx, hy);
      if ((w.legHp[i] as number) <= 0) return;
      if (dt > 0) {
        const goal = goalOf({ i, side, pair, arm: isArm(w.legHp, i), sim, posture, temper, grip: this.mouthHand, tip, t });
        if (stepLeg(this.legs, w.legHp, i, goal, posture.moved, stride) && !leg.rope) this.footfalls.push({ x: leg.x, y: leg.y, hard });
      }
      bendLeg(leg, i, size, clawOf(sim, temper, i), dt);
    });
  }

  // ── Drawing ─────────────────────────────────────────────────────────────

  drawBehind(s: ShapeBatch, sim: Sim): void {
    const { posture, spool, line, t } = this;
    line.draw(s, sim.scroll);
    if (sim.weaver.mode === "weaveWindup") this.drawSpinning(s, sim);
    // Nothing crosses in front of the spool: it is what is doing the lifting.
    for (const i of [3, 7, 2, 6, 1, 5]) this.drawLimb(s, sim, i);
    spool.draw(s, sim, posture, this.open, this.temper.gold, line.parted < 0, t);
  }

  drawFront(s: ShapeBatch, sim: Sim): void {
    const { posture, temper, t } = this;
    s.shade(posture.x, posture.y, 2.6, 0.5);
    drawHips(s, posture);
    // The forelegs come out from under the shield and over everything else.
    for (const i of [0, 4]) this.drawLimb(s, sim, i);
    drawShield(s, posture);
    this.palps.draw(s, posture);
    // Watching you; or the leg she has just felt go.
    const knee = temper.staringAt === null ? null : (this.legs[temper.staringAt] as Leg).knee;
    drawHead(s, sim, posture, temper, knee ? { x: knee[0], y: knee[1] } : sim.larva, t);
  }

  drawSevered(s: ShapeBatch): void {
    this.severed.draw(s);
  }

  private drawSpinning(s: ShapeBatch, sim: Sim): void {
    const w = sim.weaver;
    const from = sim.mind.weaveFrom;
    const [x, y] = this.spool.tip(this.posture);
    const tip = { x, y };
    /** Whichever back leg has drawn it out farthest. */
    let hand: Point = tip;
    for (const i of [7, 3]) {
      const leg = this.legs[i] as Leg;
      if ((w.legHp[i] as number) > 0 && (leg.x - hand.x) * from > 0) hand = leg;
    }
    drawSpunThread(s, w, from, hand, tip, this.t);
  }

  private drawLimb(s: ShapeBatch, sim: Sim, i: number): void {
    const w = sim.weaver;
    const hp = w.legHp[i] as number;
    const leg = this.legs[i] as Leg;
    if (hp <= 0) {
      // It still tries to walk.
      const swing = isHung(w.mode) ? 0 : 0.35 * Math.sin(w.stride * Math.PI * 2 + i);
      drawStump(s, leg.hip, sideOf(i), this.posture.roll + swing, this.stumpGlow[i] as number);
      return;
    }
    const full = FLOORS[LEG_ORDER.findIndex((n) => n === i)]?.legHp ?? 1;
    drawLeg(s, leg.hip, leg.knee, leg.ankle, leg.x, leg.y, {
      hurt: 1 - hp / full, flash: this.crackFlash[i] as number, claw: clawOf(sim, this.temper, i), side: sideOf(i),
      size: 0.7 + 0.3 * this.open, grip: leg.load, rope: leg.rope
    });
  }
}
