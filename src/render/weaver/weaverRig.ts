import { damp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { Spring } from "../../shared/spring.ts";
import { wholeLeg } from "../../sim/floors.ts";
import type { Sim } from "../../sim/sim.ts";
import { ropeX } from "../../sim/cutting.ts";
import { isLast } from "../../sim/weaver/last.ts";
import type { WeaverMode } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { Mood } from "../engine/mood.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, RED } from "../palette.ts";
import type { Pair } from "./anatomy.ts";
import { HIPS, LEG_COUNT, hasLine, isArm, isPulling, pairOf, sideOf, tiredness } from "./anatomy.ts";
import { Attention } from "./attention.ts";
import { drawCloth } from "./cloth.ts";
import type { View } from "../props/view.ts";
import { CUT_Y, CutRope, HEMP } from "./cutRope.ts";
import { Daylight } from "./daylight.ts";
import { Dragline } from "./dragline.ts";
import { drawEyes } from "./eyes.ts";
import { drawBead, drawHips, drawHoods, drawJaws, drawShield } from "./head.ts";
import { bendLeg, hangShin } from "./legs/bend.ts";
import { castLeg, drawLeg } from "./legs/drawLeg.ts";
import { drawContact, drawPeel } from "./legs/foot.ts";
import { Footing } from "./legs/footing.ts";
import type { Stride } from "./legs/gait.ts";
import { stepLeg } from "./legs/gait.ts";
import { clawOf, goalOf } from "./legs/goals.ts";
import type { Leg } from "./legs/leg.ts";
import { newLeg } from "./legs/leg.ts";
import { drawNet } from "./legs/net.ts";
import { SeveredLegs } from "./legs/severedLegs.ts";
import { Stitches } from "./legs/stitches.ts";
import { drawStump, drawTorn, stumpSwing } from "./legs/wounds.ts";
import { Palps } from "./palps.ts";
import { Posture } from "./posture.ts";
import type { Figure } from "./puppet/figure.ts";
import { drawSpunThread } from "./spinning.ts";
import { Spool } from "./spool.ts";
import { NightEyes } from "./nightEyes.ts";
import { drawStreamers, falling } from "./streamers.ts";
import { Temper } from "./temper.ts";

/**
 * The Weaver. She hangs head down from her own line with her silk wound on her
 * back, and climbs by winding herself up it: the spool turns, the last pair of
 * legs feeds it hand over hand, the rest brace across the shaft and haul. As the
 * legs go, the spool does more of the work and the body swings more heavily.
 *
 * This is only the order she moves and is drawn in. Her weight is in posture.ts,
 * her mind in temper.ts and attention.ts, how she walks in legs/, what she hangs
 * from in dragline.ts, and her face in head.ts and eyes.ts.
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
  private readonly attention = new Attention();
  private readonly footing = new Footing();
  private readonly spool = new Spool();
  private readonly palps = new Palps();
  private readonly line = new Dragline();
  private readonly cut = new CutRope();
  /** All there is of her in the dark, and what she keeps off you. */
  readonly night = new NightEyes();
  private readonly day = new Daylight();
  private readonly severed = new SeveredLegs();
  private readonly stitches = new Stitches();
  /** How far the shin of a broken knee has dropped, 0 to 1. */
  private readonly limp = new Spring();
  /** How much further up her line begins on the puppet than in the drawing. */
  private higher = 0;
  /** 0 curled and asleep, 1 fully braced. */
  private open = 0;
  private t = 0;
  private mode: WeaverMode | null = null;
  private lastStride = 0;
  /** What the lamps put along the underside of her. */
  private low: Rgb = [0, 0, 0];
  /** How lately each leg went, and how lately it was cracked, 1 to 0. */
  private readonly stumpGlow: number[] = new Array<number>(LEG_COUNT).fill(0);
  private readonly crackFlash: number[] = new Array<number>(LEG_COUNT).fill(0);

  /** Where your line is held. */
  get mouthHand(): Point {
    return this.palps.grip;
  }

  /** How far down the picture she has come from where the game has her, to look at you. */
  get stoops(): number {
    return this.mode === "away" ? this.posture.stoops : 0;
  }

  /** Whether a leg has come off and is still on its way down. */
  isFalling(i: number): boolean {
    return this.severed.has(i);
  }

  /** Struck, and none the worse: she rocks, and that is all. */
  bump(dx: number, dy: number): void {
    this.posture.jolt(dy * 7, (dx || 0.3) * 11);
  }

  crack(i: number): void {
    this.crackFlash[i] = 1;
  }
  sever(i: number, dx: number): void {
    this.severed.add(this.legs[i] as Leg, i, dx);
    this.stumpGlow[i] = 1;
    this.line.ring = 1;
    this.posture.jolt(7, sideOf(i) * 9);
  }

  /** What comes back up from the floor below, with a breath of the lamps in it. Only a breath: gold on her has to mean something. */
  light({ low, warm, lamps }: Mood, still: boolean): void {
    this.posture.still = still;
    const grey = (warm[0] + warm[1] + warm[2]) / 3;
    const k = 0.07 * lamps;
    const c = mix3(warm, [grey, grey, grey], 0.5);
    this.low = [c[0] * k + low[0] * 0.9, c[1] * k + low[1] * 0.9, c[2] * k + low[2] * 0.9];
  }

  update(sim: Sim, dt: number): void {
    const w = sim.weaver;
    const { attention, posture, temper, spool, line } = this;
    this.t += dt;
    const { t } = this;
    const fresh = posture.track(w, dt);
    if (w.mode !== this.mode) this.enter(sim, this.mode, w.mode);
    this.mode = w.mode;
    this.open += ((w.mode !== "sleep" ? 1 : 0) - this.open) * damp(w.mode === "wake" ? 7 : 4, dt);

    temper.update(sim, dt);
    attention.update(sim, posture, temper, this.legs, t, dt);
    posture.update(sim, t, temper.manner?.lean?.(temper.mannerTime) ?? 0, dt);
    spool.update(sim, posture, line, t, dt);

    const [x, y] = spool.tip(posture);
    const tip = { x, y };
    if (fresh) line.place(x, y);
    if (hasLine(sim)) line.tie();
    else line.part(sim.phase === "cut" ? CUT_Y - y - this.higher : undefined);
    line.streams = sim.phase === "fall";
    this.cut.update(sim, dt);
    for (const it of [this.night, this.day]) it.update(sim, dt);
    line.wear = sim.phase === "cut" ? this.cut.wear : null;
    line.pivot = w.mode === "dangles" ? { x: ropeX(sim), h: CUT_Y - y - this.higher } : null;
    line.update(dt, tip, w.mode === "drop" ? 0 : isPulling(sim) ? 0.75 + 0.25 * Math.sin(w.stride * Math.PI * 4) : 0.35);

    this.walk(sim, tip, dt);
    this.stitches.update(sim, dt);
    this.severed.update(dt);
    this.palps.update(sim, posture, temper.jaw(t), t);
  }

  /** On the walls, behind everybody. */
  drawBackdrop(s: ShapeBatch, sim: Sim, view: View): void {
    this.day.draw(s, sim, view);
    this.night.draw(s, view.high);
  }
  /** Over you: what the day is doing about you. */
  drawDay(s: ShapeBatch, sim: Sim): void {
    this.day.drawOver(s, sim);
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
    this.footing.update(sim);
    // After you, up her own line: as many hands to it as it takes.
    const after = w.mode === "dangles" && sim.cut.left > 1;
    const was = this.lastStride;
    const now = after ? (was + Math.max(0, posture.vy) * 0.24 * dt) % 1 : w.stride;
    const stride: Stride = {
      dt, footing: this.footing, vx: w.vx, vy: posture.vy, scroll: sim.scroll, scrollV: sim.scrollV,
      half: pulling ? 0.5 / (0.35 + sim.scrollV * 0.095) : after ? 0.8 : 9, from: was, to: pulling || after ? now : -1,
      line: this.line, tipX: tip.x, tipY: tip.y, tired: tiredness(sim), idle: w.mode === "perch" && !temper.manner
    };
    this.lastStride = now;
    const size = 0.4 + 0.6 * this.open;
    const hard = w.mode === "wake" || w.mode === "dropped";
    const k = w.modeLength > 0 ? w.modeTime / w.modeLength : 0;
    this.legs.forEach((leg, i) => {
      this.stumpGlow[i] = Math.max(0, (this.stumpGlow[i] as number) - dt * 0.25);
      this.crackFlash[i] = Math.max(0, (this.crackFlash[i] as number) - dt * 2.2);
      const side = sideOf(i);
      const pair = pairOf(i);
      const [hx, hy] = HIPS[pair] as Pair;
      leg.hip = posture.onBody(side * hx, hy);
      if ((w.legHp[i] as number) <= 0) return;
      const hurt = hurtOf(sim, i);
      if (dt > 0) {
        // It shakes when there is weight on it.
        if (!posture.still) leg.give.speed += Math.sin(t * 37 + i) * hurt * hurt * leg.load * dt * 110;
        const goal = goalOf({
          i, side, pair, arm: isArm(w.legHp, i), hip: leg.hip, sim, posture, temper, palm: this.mouthHand, tip, k, hurt, sting: this.crackFlash[i] as number, t
        });
        if (stepLeg(this.legs, w.legHp, i, goal, posture.moved, stride) && !leg.rope) this.footfalls.push({ x: leg.x, y: leg.y, hard });
      }
      if (pair === 3) this.pinch(leg, side, tip);
      bendLeg(leg, i, size, clawOf(sim, temper, i), dt);
      if (i === sim.targetLeg) this.letHang(sim, leg, i, dt);
    });
  }

  /** With the knee gone, what is below it only hangs, and drags after her. */
  private letHang(sim: Sim, leg: Leg, i: number, dt: number): void {
    const gone = (sim.weaver.legHp[i] as number) <= kneeGone(sim);
    if (!gone) this.limp.at = this.limp.speed = 0;
    else this.limp.to(1, dt, 9, 0.35);
    if (gone) hangShin(leg, i, this.limp.at, this.posture.vy, this.t);
  }

  /** Her line gives a little toward the foot that has hold of it. */
  private pinch(leg: Leg, side: -1 | 1, tip: Point): void {
    const p = this.line.pinches[side < 0 ? 0 : 1];
    if (leg.rope) p.h = leg.y - tip.y;
    p.aside = side * 0.3 * (leg.rope || leg.load < 0.5 ? leg.load : 0);
  }

  // ── Drawing, with a pen ─────────────────────────────────────────────────────────────

  drawBehind(s: ShapeBatch, sim: Sim): void {
    const { legs, line, posture, spool, t } = this;
    const alive = legs.filter((_, i) => (sim.weaver.legHp[i] as number) > 0);
    // What she keeps the light off, under everything.
    for (const leg of alive) {
      castLeg(s, leg, 0.7 + 0.3 * this.open);
      drawContact(s, leg);
      drawPeel(s, leg, sim.scroll);
    }
    line.draw(s, sim.scroll);
    drawStreamers(s, posture, falling(sim), t);
    if (sim.weaver.mode === "weaveWindup") this.drawSpinning(s, sim);
    // Nothing crosses in front of the spool: it is what is doing the lifting.
    for (const i of [3, 7, 2, 6, 1, 5]) this.drawLimb(s, sim, i);
    spool.draw(s, sim, posture, this.open, this.temper.gold, line.parted < 0, this.low, t);
  }

  drawFront(s: ShapeBatch, sim: Sim): void {
    const { low, posture, temper, t } = this;
    const [tx, ty] = this.spool.tip(posture);
    this.higher = 0;
    this.cut.draw(s, sim, { x: tx, y: ty }, (h) => this.line.at(h), BONE);
    s.shade(posture.x, posture.y, 2.6, 0.5);
    drawHips(s, posture, low);
    // The forelegs come out from under the shield and over everything else.
    for (const i of [0, 4]) this.drawLimb(s, sim, i);
    drawCloth(s, this.legs[0] as Leg, this.legs[4] as Leg, temper.manner?.cloth?.(temper.mannerTime) ?? 0, t);
    drawShield(s, posture, low);
    this.palps.draw(s, posture, low);
    drawJaws(s, sim, posture, temper, t, low);
    // Under her eyes, or its gold would get into the red of them.
    const [x, y] = posture.onHead(0, 2.42);
    drawBead(s, sim, { x, y }, t);
    drawEyes(s, sim, posture, temper, this.attention);
    drawHoods(s, sim, posture, temper, low);
    const leg = this.legs[sim.targetLeg] as Leg;
    this.stitches.seat(leg.hip, leg.knee, leg.ankle);
    this.stitches.draw(s, sim, t);
  }

  /** `bare` when the puppet has drawn the legs themselves. */
  drawSevered(s: ShapeBatch, bare: boolean): void {
    this.severed.draw(s, this.low, bare);
  }

  // ── Drawing, round the puppet ───────────────────────────────────────────

  /** What is under her feet, and what is left of her line. */
  drawUnder(s: ShapeBatch, sim: Sim, her: Figure): void {
    this.legs.forEach((leg, i) => {
      if ((sim.weaver.legHp[i] as number) <= 0) return;
      drawContact(s, leg);
      drawPeel(s, leg, sim.scroll);
    });
    if (this.line.parted >= 0 && !(sim.lift && isLast(sim))) this.line.draw(s, sim.scroll, her.tip);
    drawStreamers(s, this.posture, falling(sim), this.t);
  }

  /** What shines: where she is hurt, and what she means by it. */
  drawOver(s: ShapeBatch, sim: Sim, her: Figure): void {
    const { t, temper } = this;
    her.limbs.forEach(({ hip, knee, ankle, foot }, i) => {
      if ((sim.weaver.legHp[i] as number) <= 0) {
        drawTorn(s, hip, sideOf(i), this.stumpGlow[i] as number, i);
        return;
      }
      if (i === sim.targetLeg) this.stitches.seat(hip, knee, ankle);
      const claw = clawOf(sim, temper, i);
      if (claw <= 0.02) return;
      s.glowLine(ankle[0], ankle[1], foot[0], foot[1], 0.62, 0.3, RED, claw * 0.5);
      s.line(ankle[0], ankle[1], foot[0], foot[1], 0.05, 0.09, RED, claw * 1.6, 0.5);
    });
    drawNet(s, sim, her.limbs, t);
    this.higher = her.tip.y - this.spool.tip(this.posture)[1];
    this.cut.draw(s, sim, her.tip, (h) => this.line.at(h), HEMP);
    this.stitches.draw(s, sim, t);
    if (temper.menace > 0.02) s.glow(her.face.x, her.face.y, 1.7, RED, 0.15 * temper.menace);
    drawBead(s, sim, her.mouth, t);
    if (sim.weaver.mode === "weaveWindup") {
      const feet = her.limbs.map(({ foot: [x, y] }) => ({ x, y }));
      drawSpunThread(s, sim.weaver, sim.mind.weaveFrom, this.spinner(sim, feet, her.tip), her.tip, t);
    }
  }

  private drawSpinning(s: ShapeBatch, sim: Sim): void {
    const [x, y] = this.spool.tip(this.posture);
    const tip = { x, y };
    drawSpunThread(s, sim.weaver, sim.mind.weaveFrom, this.spinner(sim, this.legs, tip), tip, this.t);
  }
  /** Whichever back foot has drawn it out farthest. */
  private spinner({ weaver, mind }: Sim, feet: readonly Point[], tip: Point): Point {
    let hand = tip;
    for (const i of [7, 3]) {
      const foot = feet[i] as Point;
      if ((weaver.legHp[i] as number) > 0 && (foot.x - hand.x) * mind.weaveFrom > 0) hand = foot;
    }
    return hand;
  }

  private drawLimb(s: ShapeBatch, sim: Sim, i: number): void {
    const w = sim.weaver;
    const leg = this.legs[i] as Leg;
    const side = sideOf(i);
    if ((w.legHp[i] as number) <= 0) {
      drawStump(s, leg.hip, side, this.posture.roll + stumpSwing(w, i, this.t), this.stumpGlow[i] as number, this.low, BONE, i);
      return;
    }
    drawLeg(s, leg, { claw: clawOf(sim, this.temper, i), side, size: 0.7 + 0.3 * this.open, low: this.low, index: i });
  }
}

/** How worn a leg is: 0 whole, 1 all but gone. */
function hurtOf(sim: Sim, i: number): number {
  const full = wholeLeg(i);
  return Math.max(0, 1 - (sim.weaver.legHp[i] as number) / full);
}

/** What is left of a leg when its knee has given: the hip's half of it. */
const kneeGone = (sim: Sim): number => sim.plan.legHp / 2;
