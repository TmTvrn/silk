/**
 * The Weaver. She hangs head down from her own line with her silk wound on her
 * back, and climbs by winding herself up it: the spool turns, the last pair of
 * legs feeds it hand over hand, the rest brace across the shaft and haul. As the
 * legs go, the spool does more of the work and the body swings more heavily.
 *
 * This file is how she acts and how she is drawn. weaverLegs.ts is how she walks,
 * dragline.ts what she hangs from.
 */
import { FLOORS, LEG_ORDER } from "../../sim/floors.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA, WEAVER } from "../../sim/tuning.ts";
import type { WeaverMode } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, INK, PALE, RED } from "../palette.ts";
import type { Pt } from "./dragline.ts";
import { Dragline } from "./dragline.ts";
import type { Goal, Leg, Stride } from "./weaverLegs.ts";
import { FEMUR, PAIR, SIDE, TARSUS, TIBIA, drawLeg, moveLeg, newLeg, solveLeg } from "./weaverLegs.ts";

const LENGTHS = [FEMUR, TIBIA, TARSUS] as const;
/** Body scale. */
const B = 1.16;
/** Length of the spool, waist to spinnerets. */
const SPOOL = 4.8;
/** How far above her middle each bracing pair likes to grip, front (toward you) to back. */
const RISE = [-4.6, 0.4, 4.7] as const;
const HIP: readonly (readonly [number, number])[] = [
  [0.86, 0.62], [1.12, 0.2], [1.14, -0.3], [0.86, -0.74]
];

interface Severed {
  pts: { x: number; y: number; px: number; py: number }[];
  t: number;
}

export interface Footfall {
  x: number;
  y: number;
  hard: boolean;
}

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const ease = (k: number): number => k * k * (3 - 2 * k);
const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
/** Shortest way round from one angle to another. */
const turn = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** The last leg is gone and she hangs from you. */
const HUNG: readonly WeaverMode[] = ["slip", "hang", "fall", "kept"];

export class WeaverRig {
  legs: Leg[] = Array.from({ length: 8 }, (_, i) => newLeg(i));
  severed: Severed[] = [];
  footfalls: Footfall[] = [];
  readonly line = new Dragline();
  /** 0 curled and asleep, 1 fully braced. */
  open = 0;
  /** Seconds of speech left: her jaws and palps move while it runs. */
  talk = 0;
  /** Where your line is held. */
  mouthHand: Pt = { x: 0, y: 0 };
  /** Her middle as drawn, and which way her head points: 0 is straight down. */
  private cx = 0;
  private cy = 0;
  private roll = 0;
  private rollV = 0;
  private bob = 0;
  private bobV = 0;
  private sway = 0;
  private swayV = 0;
  private head = 0;
  private cock = 0;
  private nextCock = 1;
  private abdomen = 0;
  private abdomenV = 0;
  private squash = 0;
  private spin = 0;
  private spinV = 0;
  private menace = 0;
  private dim = 0;
  private gold = 0;
  private blink = 0;
  private nextBlink = 2;
  private groom = 0;
  private nextGroom = 2.5;
  private notice = 0;
  private noticed = 0;
  private rake = 0;
  private t = 0;
  private lastVx = 0;
  private lastFlinch = 0;
  private hurts = 0;
  private strideWas = 0;
  private mode: WeaverMode | null = null;
  private from: -1 | 1 = 1;
  private stump: number[] = new Array<number>(8).fill(0);
  private crackFlash: number[] = new Array<number>(8).fill(0);
  private hands: Pt[] = [];
  private was: Pt | null = null;
  private wasBody: Pt | null = null;
  private vy = 0;

  crack(i: number): void {
    this.crackFlash[i] = 1;
  }

  /** She looks at the leg you are taking from her, and then at you. */
  half(i: number): void {
    this.notice = 1.25;
    this.noticed = i;
  }

  sever(i: number, dx: number): void {
    const l = this.legs[i] as Leg;
    const pts = [l.hip, l.knee, l.ankle, [l.x, l.y] as [number, number]];
    const out = SIDE(i);
    this.severed.push({
      pts: pts.map(([x, y], k) => ({
        x, y, px: x - (out * (5 + k * 2.4) + dx * 6) / 120, py: y - (13 - k * 5) / 120
      })),
      t: 0
    });
    this.stump[i] = 1;
    this.line.ring = 1;
    this.bobV -= 7;
    this.swayV += out * 9;
  }

  /** A point on her body. +y is toward her head. */
  private local(lx: number, ly: number): [number, number] {
    const c = Math.cos(this.roll);
    const s = Math.sin(this.roll);
    return [this.cx + (lx * c + ly * s) * B, this.cy + (lx * s - ly * c) * B];
  }
  /** A point on her head, which turns on its neck. */
  private face(lx: number, ly: number): [number, number] {
    const c = Math.cos(this.head);
    const s = Math.sin(this.head);
    const y = ly - 0.66;
    return this.local(lx * c + y * s, 0.66 + y * c - lx * s);
  }

  update(sim: Sim, dt: number): void {
    const w = sim.weaver;
    const l = sim.larva;
    this.t += dt;
    const fresh = this.was === null;
    const was = this.was ?? { x: w.x, y: w.y };
    this.was = { x: w.x, y: w.y };
    if (dt > 0) this.vy += (clamp((w.y - was.y) / dt, -80, 60) - this.vy) * damp(30, dt);
    const mode = w.mode;
    const hung = HUNG.includes(mode);
    const alive = sim.legsLeft;
    if (mode !== this.mode) this.enter(sim, this.mode, mode);
    this.mode = mode;
    this.open += ((mode !== "sleep" ? 1 : 0) - this.open) * damp(mode === "wake" ? 7 : 4, dt);

    this.moods(sim, dt);
    const pulling = mode !== "sleep" && !hung && sim.scrollV > 1;

    // Weight. The more legs she has lost, the more she swings from what is left.
    const few = 1 - Math.max(0, alive - 1) / 7;
    const beat = pulling ? Math.cos(w.stride * Math.PI * 2) : 0;
    const left = [0, 1, 2, 3].filter((i) => (w.legHp[i] as number) > 0).length;
    const lop = alive > 0 ? (left * 2 - alive) / alive : 0;
    // One arm: up on the pull, down again while it lets go to reach.
    const lurch = alive === 1 && pulling ? -beat * 0.5 : alive === 2 && pulling ? Math.sin(w.stride * Math.PI * 4) * 0.2 : 0;
    this.bobV += ((lurch - this.bob) * 70 - this.bobV * (9 - 4 * few)) * dt;
    this.bob += this.bobV * dt;
    const push = beat * (0.1 + 0.3 * few * few) + lop * 0.35 * few;
    this.swayV += ((push - this.sway) * (46 - 26 * few) - this.swayV * (8 - 5.5 * few)) * dt;
    this.sway += this.swayV * dt;
    if (hung) {
      this.bob *= Math.exp(-3 * dt);
      this.sway *= Math.exp(-3 * dt);
      // Your line has her by the front now, and all that weight swings round under it.
      const to = turn(this.roll, Math.atan2(l.x - w.x, w.y - l.y));
      this.rollV += (to * 16 - this.rollV * 3.6) * dt;
      this.roll += this.rollV * dt;
    } else {
      const writhe = mode === "bitten" ? Math.sin(this.t * 15) * 0.1 : 0;
      this.roll = w.tilt + this.sway * 0.22 + writhe;
      this.rollV = 0;
    }
    const shake = w.aimLocked && mode === "dropWind" ? Math.sin(this.t * 70) * 0.045 : 0;
    this.cx = w.x + this.sway + shake;
    this.cy = w.y + this.bob;
    const body = this.wasBody ?? { x: this.cx, y: this.cy };
    const moved = { x: this.cx - body.x, y: this.cy - body.y };
    this.wasBody = { x: this.cx, y: this.cy };

    this.stepSpool(sim, dt, pulling, hung);
    const [tx, ty] = this.tip();
    if (fresh) this.line.place(tx, ty);
    if (hung) this.line.part();
    this.line.update(dt, { x: tx, y: ty }, mode === "drop" ? 0 : pulling ? 0.75 + 0.25 * Math.sin(w.stride * Math.PI * 4) : 0.35);

    const crossed = Math.floor(this.strideWas * 2) !== Math.floor(w.stride * 2);
    this.strideWas = w.stride;
    const stride: Stride = {
      dt, x: this.cx, y: this.cy, vx: w.vx, vy: this.vy, scroll: sim.scroll, scrollV: sim.scrollV,
      half: pulling ? 0.5 / (0.35 + sim.scrollV * 0.095) : 9,
      turn: pulling && crossed ? (w.stride < 0.5 ? 1 : 0) : -1,
      line: this.line, tipY: ty, tired: this.tired(sim)
    };
    const size = 0.4 + 0.6 * this.open;
    for (let i = 0; i < 8; i++) {
      this.stump[i] = Math.max(0, (this.stump[i] as number) - dt * 0.25);
      this.crackFlash[i] = Math.max(0, (this.crackFlash[i] as number) - dt * 2.2);
      const leg = this.legs[i] as Leg;
      const [hx, hy] = HIP[PAIR(i)] as readonly [number, number];
      leg.hip = this.local(SIDE(i) * hx, hy);
      if ((w.legHp[i] as number) <= 0) continue;
      if (dt > 0 && moveLeg(this.legs, w.legHp, i, this.goal(sim, i), moved, stride) && !leg.rope) {
        this.footfalls.push({ x: leg.x, y: leg.y, hard: mode === "wake" || mode === "dropped" });
      }
      solveLeg(leg, i, size, this.claw(sim, i), dt);
    }
    this.stepSevered(dt);
    this.reachHands(sim);
  }

  /** What changes the moment she changes her mind. */
  private enter(sim: Sim, was: WeaverMode | null, now: WeaverMode): void {
    const line = this.line;
    if (now === "dropped") {
      line.ring = 1;
      this.bobV -= 13;
    } else if (now === "climbBack") line.ring = Math.max(line.ring, 0.5);
    else if (now === "spit") this.bobV += 6;
    else if (now === "weave") line.ring = 0.5;
    else if (now === "weaveWind") this.from = sim.weaver.x > 0 ? 1 : -1;
    if (was === "bitten" && sim.stats.hurts > this.hurts) this.rake = 1;
    this.hurts = sim.stats.hurts;
    if (now === "drop") this.talk = 0;
    if (now === "perch") {
      this.nextGroom = 2.2;
      this.nextCock = 0.6;
    }
  }

  /** 0 fresh, 1 at the end of her strength. */
  private tired(sim: Sim): number {
    return clamp((4.5 - sim.legsLeft) / 3.5, 0, 1);
  }

  private moods(sim: Sim, dt: number): void {
    const w = sim.weaver;
    const l = sim.larva;
    const mode = w.mode;
    const wind = sim.windingUp;
    const angry = (wind && wind !== "weave") || mode === "drop" || mode === "yank" || mode === "reel" || sim.clawing || this.rake > 0;
    const glare = this.notice > 0 && this.notice < 0.75 ? 0.75 : 0;
    const want = angry ? 1 : Math.max(glare, mode === "wake" ? 0.7 : mode === "bitten" ? 0.35 : 0);
    this.menace += (want - this.menace) * damp(want > this.menace ? (sim.clawing ? 22 : 13) : 5, dt);
    const out = mode === "stagger" ? 0.75 : mode === "hang" || mode === "slip" ? 0.3 : 0;
    this.dim += (out - this.dim) * damp(6, dt);
    const open = sim.exposed ? 1 : wind === "spit" ? 0.55 * (w.modeTime / w.modeLength) : wind === "weave" ? 0.8 : 0;
    this.gold += (open - this.gold) * damp(8, dt);
    this.talk = Math.max(0, this.talk - dt);
    this.notice = Math.max(0, this.notice - dt);
    this.rake = Math.max(0, this.rake - dt * 3.6);

    this.nextBlink -= dt;
    const tired = this.tired(sim);
    if (this.nextBlink < 0) {
      this.nextBlink = 1.6 + Math.random() * 4;
      this.blink = 1;
    }
    this.blink = Math.max(0, this.blink - dt * (7 - 4.5 * tired));

    const idle = mode === "perch";
    this.nextGroom -= dt;
    if (idle && this.nextGroom < 0) {
      this.groom = 1;
      this.nextGroom = 5 + Math.random() * 3;
    }
    this.groom = idle ? Math.max(0, this.groom - dt / 2.1) : 0;
    // Head on one side, then the other: she has all night.
    this.nextCock -= dt;
    if (this.nextCock < 0) {
      this.nextCock = 1.2 + Math.random() * 2.2;
      this.cock = (this.cock > 0 ? -1 : 1) * (0.14 + Math.random() * 0.24);
    }
    const at = Math.atan2(l.x - w.x, w.y - l.y);
    let look = clamp(turn(this.roll, at) * 0.5, -0.4, 0.4);
    if (idle) look = look * 0.8 + this.cock;
    if (this.notice > 0.75) look = SIDE(this.noticed) * 0.75;
    else if (mode === "weave") look = -this.from * 0.6;
    else if (mode === "weaveWind") look = this.from * 0.3 + Math.sin(this.t * 7) * 0.08;
    else if (mode === "bitten") look = Math.sin(this.t * 21) * 0.24;
    else if (mode === "stagger") look = Math.sin(this.t * 5) * 0.3;
    else if (mode === "kept") look = this.cock * 0.6;
    if (mode === "sleep") look = 0;
    this.head += (look - this.head) * damp(this.notice > 0 || mode === "bitten" ? 15 : idle ? 5 : 8, dt);
  }

  private stepSpool(sim: Sim, dt: number, pulling: boolean, hung: boolean): void {
    const w = sim.weaver;
    const mode = w.mode;
    // Turning speed is climbing speed: every unit of shaft is a unit of line on the spool.
    const rise = sim.scrollV + this.vy;
    const heave = pulling ? 1 + 0.55 * Math.sin(w.stride * Math.PI * 4) : 1;
    const want = hung ? 0 : mode === "sleep" ? 0.12 * Math.sin(this.t * 0.5) : clamp((rise * heave) / 1.15, -34, 34);
    this.spinV += (want - this.spinV) * damp(mode === "drop" || mode === "climbBack" ? 40 : 14, dt);
    this.spin += this.spinV * dt;
    this.line.slack += ((mode === "drop" ? 1 : 0) - this.line.slack) * damp(mode === "drop" ? 26 : 16, dt);
    if (w.flinch > this.lastFlinch + 0.2) this.line.ring = Math.max(this.line.ring, 0.4);
    this.lastFlinch = w.flinch;

    // The abdomen hangs from the line; the rest of her moves about below it.
    const ax = clamp((w.vx - this.lastVx) / Math.max(dt, 1e-3), -160, 160);
    this.lastVx = w.vx;
    const wind = sim.windingUp;
    const target = hung ? this.roll : wind === "spit" ? -w.tilt * 0.9 : w.x * 0.012 + w.tilt * 0.22 - this.sway * 0.12;
    const pump = mode === "bitten" ? Math.sin(this.t * 13) * 60 : 0;
    this.abdomenV += (turn(this.abdomen, target) * (hung ? 40 : 60) + ax * 0.06 + pump * 0.2 - this.abdomenV * (hung ? 3 : 7)) * dt;
    this.abdomen += this.abdomenV * dt;
    const press = wind === "spit" ? 0.28 : mode === "dropWind" ? 0.42 : mode === "dropped" ? 0.22 * Math.exp(-w.modeTime * 5) : mode === "drop" ? -0.3 : pulling ? -0.05 + 0.07 * Math.sin(w.stride * Math.PI * 4) : 0;
    this.squash += (press - this.squash) * damp(mode === "drop" ? 20 : 9, dt);
  }

  /** Legs that act as arms: the front pair, or whatever is left when they are gone. */
  private arm(sim: Sim, i: number): boolean {
    const legs = sim.weaver.legHp;
    return PAIR(i) === 0 || (PAIR(i) === 3 && (legs[0] as number) <= 0 && (legs[4] as number) <= 0);
  }

  private claw(sim: Sim, i: number): number {
    const mode = sim.weaver.mode;
    if (this.rake > 0) return this.arm(sim, i) ? 1 : 0;
    if (mode === "dropWind" || mode === "drop") return this.arm(sim, i) ? this.menace : 0;
    return sim.clawing && (this.arm(sim, i) || PAIR(i) === 1) ? this.menace : 0;
  }

  private goal(sim: Sim, i: number): Goal {
    const w = sim.weaver;
    const l = sim.larva;
    const s = SIDE(i);
    const p = PAIR(i);
    const wall = ARENA.HALF_WIDTH - 0.12;
    const arm = this.arm(sim, i);
    const t = this.t;
    const free = (dx: number, dy: number, rate = 14): Goal => ({ k: "free", x: clamp(this.cx + s * dx, -wall, wall), y: this.cy + dy, rate });
    const hold: Goal = p === 3 ? { k: "rope", h: 1.55 } : { k: "wall", y: RISE[p] as number };
    if (this.rake > 0 && arm) {
      // Straight through where you are.
      const u = 1 - this.rake;
      return { k: "free", x: this.cx + s * (5.4 - 9 * u), y: this.cy - 1.5 - 4 * Math.sin(u * 2.4), rate: 34 };
    }
    switch (w.mode) {
      case "sleep":
        return free(0.3 + p * 0.12, -2.9 + p * 0.5, 9);
      case "spitWind":
        // Reared, arms wide round what she is about to say to you.
        if (p === 0) return free(5.8 - (w.modeTime / w.modeLength) * 1.5, -0.9 + (w.modeTime / w.modeLength) * 0.9 + Math.sin(t * 24) * 0.05, 11);
        break;
      case "spit":
        if (p === 0 && w.modeTime < 0.24) return free(6.6, 1.6, 26);
        break;
      case "dropWind":
        if (arm) return free(1.55, -5.4 + Math.sin(t * 31 + i) * 0.1, 15);
        // The last thing to let go is her hold on the line.
        if (p === 3) return w.aimLocked ? free(3.1, 9.6, 16) : hold;
        return { k: "wall", y: (RISE[p] as number) + 1.4 };
      case "drop":
        return arm ? free(1.3, -5.6, 26) : free(1.7 + p * 0.55, 4.2 + p * 1.7, 26);
      case "dropped":
        return p === 3 ? { k: "rope", h: 2.6 } : { k: "wall", y: [-2.6, 1.6, 5.4][p] as number };
      case "climbBack": {
        // Kick off, and let the spool take her.
        const k = w.modeTime / w.modeLength;
        if (p < 3 && k > 0.07 && k < 0.5) return free(2.6 + p * 1.0, -6.4 + p * 1.5 + Math.sin(t * 20 + i) * 0.2, 13);
        break;
      }
      case "yankWind":
      case "reel": {
        if (p !== 0) break;
        // Hand over hand down your line: a quick reach, a long pull.
        const m = this.mouthHand;
        const d = Math.hypot(l.x - m.x, l.y - m.y) || 1;
        const v = (t * (w.mode === "reel" ? 1.35 : 2.3) + (s > 0 ? 0.5 : 0)) % 1;
        const u = v < 0.28 ? ease(v / 0.28) : 1 - ease((v - 0.28) / 0.72);
        const r = 0.7 + u * 3.1;
        const off = v < 0.28 ? Math.sin((v / 0.28) * Math.PI) * 0.8 : 0;
        return { k: "free", x: m.x + ((l.x - m.x) / d) * r + s * (0.1 + off), y: m.y + ((l.y - m.y) / d) * r, rate: 26 };
      }
      case "stagger": {
        const limp = Math.sin(t * 6 + i * 1.9) * 0.6;
        if (p === 0 || p === 2 || i === 3) return free([4.0, 0, 5.4, 3.2][p] as number, ([-4.6, 0, -2.4, 7.4][p] as number) + limp, 7);
        break;
      }
      case "bitten": {
        if (sim.clawing && (arm || p === 1)) return free(p === 1 ? 6.8 : 4.5, (p === 1 ? 0.6 : -1.5) + Math.sin(t * 60 + i) * 0.12, 24);
        // Batting at something she cannot quite reach.
        if (arm && p === 0) return free(3.2 + Math.sin(t * 13 + i) * 1.6, -3.4 + Math.cos(t * 17 + i * 2) * 1.9, 18);
        break;
      }
      case "perch": {
        const right = (w.legHp[4] as number) > 0;
        if (this.groom > 0 && i === (right ? 4 : 0)) {
          const u = 1 - this.groom;
          const [mx, my] = this.face(s * (0.45 + 0.12 * Math.sin(u * 30)), 2.3 + 0.55 * Math.sin(u * 22));
          return { k: "free", x: mx, y: my, rate: u > 0.85 ? 6 : 9 };
        }
        break;
      }
      case "weaveWind": {
        if (p !== 3) break;
        // Drawing it out of herself in long pulls, one leg and then the other.
        const [x, y] = this.tip();
        const v = (t * 2.6 + (s > 0 ? 0.5 : 0)) % 1;
        const u = v < 0.7 ? ease(v / 0.7) : 1 - ease((v - 0.7) / 0.3);
        return { k: "free", x: x + this.from * (0.3 + 2.9 * u), y: y + 0.3 + Math.sin(u * Math.PI) * 0.9 - u * 0.5, rate: 24 };
      }
      case "weave": {
        if (p !== 3 || w.modeTime > 0.42) break;
        const [x, y] = this.tip();
        return { k: "free", x: x + s * (w.modeTime < 0.12 ? 0.8 : 3.6), y: y + (w.modeTime < 0.12 ? 0.6 : -0.6), rate: 26 };
      }
      default:
        break;
    }
    return hold;
  }

  /** Palps: they have your line, and they give her away. */
  private reachHands(sim: Sim): void {
    const w = sim.weaver;
    const l = sim.larva;
    const mode = w.mode;
    const t = this.t;
    const [mx, my] = this.face(0, WEAVER.MOUTH / B);
    const dx = l.x - mx;
    const dy = l.y - my;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const chat = this.jaw();
    this.hands = [-1, 1].map((o) => {
      let r = 0.3 + chat * 0.16 * o;
      let out = 0;
      if (mode === "yankWind" || mode === "yank") r += o * Math.sin(t * 15) * 0.42;
      else if (mode === "reel") r += o * Math.sin(t * 9) * 0.42;
      else if (mode === "perch") {
        // Working your line between them, the way anyone would a loose thread.
        r += o * Math.sin(t * 2.3) * 0.26;
        out = o * Math.max(0, Math.sin(t * 2.3 + 1)) * 0.16;
      } else if (mode === "hang" && o < 0) {
        // One holds on. The other reaches.
        const k = ease(clamp(w.modeTime * 0.8, 0, 1));
        r = 0.3 + k * (1.7 + 0.5 * Math.sin(t * 1.7));
        out = -0.5 * k;
      } else if (mode === "fall") {
        const k = ease(clamp(w.modeTime * 2, 0, 1));
        r = 0.4 + k * 1.6;
        out = o * k * 0.7;
      } else if (mode === "kept") {
        const v = (t * 0.75 + (o > 0 ? 0.5 : 0)) % 1;
        const near = ease(clamp((w.modeTime - 2.6) / 1.2, 0, 1));
        const u = v < 0.35 ? ease(v / 0.35) : 1 - (v - 0.35) / 0.65;
        r = lerp(0.3 + u * 2.0, Math.min(2.6, d - 0.3), near);
        out = o * (v < 0.35 ? 0.3 : 0) * (1 - near) + o * 0.34 * near;
      }
      return { x: mx + ux * r - uy * out, y: my + uy * r + ux * out };
    });
    this.mouthHand = this.hands[1] as Pt;
  }

  /** How far her jaws are open on a word. */
  private jaw(): number {
    if (this.talk <= 0) return 0;
    const t = this.t;
    return Math.max(0, Math.sin(t * 13) * 0.6 + Math.sin(t * 8.3 + 1) * 0.6) * Math.min(1, this.talk * 2) * (Math.sin(t * 1.9) > -0.6 ? 1 : 0);
  }

  private stepSevered(dt: number): void {
    const steps = Math.max(1, Math.round(dt * 120));
    for (const leg of this.severed) {
      leg.t += dt;
      for (let k = 0; k < steps; k++) {
        for (const p of leg.pts) {
          const vx = (p.x - p.px) * 0.998;
          const vy = (p.y - p.py) * 0.998;
          p.px = p.x;
          p.py = p.y;
          p.x += vx;
          p.y += vy - 34 / 14400;
          if (Math.abs(p.x) > ARENA.HALF_WIDTH - 0.1) {
            p.x = Math.sign(p.x) * (ARENA.HALF_WIDTH - 0.1);
            p.px = p.x + vx * 0.4;
          }
        }
        for (let it = 0; it < 4; it++) {
          for (let j = 0; j < 3; j++) {
            const a = leg.pts[j] as { x: number; y: number };
            const b = leg.pts[j + 1] as { x: number; y: number };
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 1;
            const e = ((d - (LENGTHS[j] as number)) / d) * 0.5;
            a.x += dx * e;
            a.y += dy * e;
            b.x -= dx * e;
            b.y -= dy * e;
          }
        }
      }
    }
    this.severed = this.severed.filter((l) => l.t < 4 && l.pts.some((p) => p.y > -24));
  }

  // ── Drawing ─────────────────────────────────────────────────────────────

  drawBehind(s: ShapeBatch, sim: Sim): void {
    this.line.draw(s, sim.scroll);
    if (sim.weaver.mode === "weaveWind") this.drawStrand(s, sim);
    // Nothing crosses in front of the spool: it is what is doing the lifting.
    for (const i of [3, 7, 2, 6, 1, 5]) this.one(s, sim, i);
    this.drawAbdomen(s, sim);
  }

  /** Barbed thread, tied off at the wall she started from and still coming out of her. */
  private drawStrand(s: ShapeBatch, sim: Sim): void {
    const w = sim.weaver;
    const k = Math.min(1, w.modeTime / 0.2);
    const legs = [7, 3].filter((i) => (w.legHp[i] as number) > 0).map((i) => this.legs[i] as Leg);
    const [tx, ty] = this.tip();
    const hand = legs.reduce((a: Pt, b) => ((b.x - a.x) * this.from > 0 ? b : a), { x: tx, y: ty });
    const end = { x: lerp(hand.x, this.from * ARENA.HALF_WIDTH, k), y: lerp(hand.y, w.y - 1.2, k) };
    s.line(tx, ty, hand.x, hand.y, 0.045, 0.045, PALE, 0.95);
    const sag = 0.5 + 1.9 * (1 - w.modeTime / w.modeLength) * Math.min(1, w.modeTime * 3) + Math.sin(this.t * 19) * 0.12;
    const n = 18;
    let px = hand.x;
    let py = hand.y;
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const x = lerp(hand.x, end.x, u);
      const y = lerp(hand.y, end.y, u) - Math.sin(u * Math.PI) * sag + Math.sin(u * 14 - this.t * 26) * 0.09 * (1 - u);
      s.line(px, py, x, y, 0.05, 0.05, BONE, 0.95);
      if (i % 2 && i < n) {
        for (const o of [-1, 1]) s.line(x, y, x + 0.16 * o, y + 0.3 * o, 0.035, 0.008, BONE, 0.9);
      }
      px = x;
      py = y;
    }
    s.glow(tx, ty, 1.2, GOLD, 0.3);
  }

  private one(s: ShapeBatch, sim: Sim, i: number): void {
    const w = sim.weaver;
    const hp = w.legHp[i] as number;
    const l = this.legs[i] as Leg;
    if (hp <= 0) {
      const g = this.stump[i] as number;
      const [hx, hy] = l.hip;
      const o = SIDE(i);
      // It still tries to walk.
      const a = this.roll + (HUNG.includes(w.mode) ? 0 : 0.35 * Math.sin(w.stride * Math.PI * 2 + i));
      const ex = hx + (o * 0.55 * Math.cos(a) - 0.12 * Math.sin(a));
      const ey = hy + (o * 0.55 * Math.sin(a) + 0.12 * Math.cos(a));
      s.limb(hx, hy, ex, ey, 0.34, 0.24, INK, 1, 0.3);
      if (g > 0) {
        s.ball(ex, ey, 0.17, GOLD, 0, 0, g * 1.4);
        s.glow(ex, ey, 0.9, GOLD, g * 0.5);
      }
      return;
    }
    const full = FLOORS[LEG_ORDER.indexOf(i as (typeof LEG_ORDER)[number])]?.legHp ?? 1;
    drawLeg(s, l.hip, l.knee, l.ankle, l.x, l.y, {
      hurt: 1 - hp / full, flash: this.crackFlash[i] as number, claw: this.claw(sim, i), side: SIDE(i),
      size: 0.7 + 0.3 * this.open, grip: l.load, rope: l.rope
    });
  }

  private tip(): [number, number] {
    const [bx, by] = this.local(0, -0.9);
    const len = SPOOL * (1 - this.squash * 0.4);
    return [bx - Math.sin(this.abdomen) * len, by + Math.cos(this.abdomen) * len];
  }

  private drawAbdomen(s: ShapeBatch, sim: Sim): void {
    const w = sim.weaver;
    const breath = Math.sin(this.t * (w.mode === "sleep" ? 1.3 : 2.6 + this.tired(sim) * 2)) * (0.02 + 0.02 * this.tired(sim));
    const [bx, by] = this.local(0, -0.9);
    const [tx, ty] = this.tip();
    const d = Math.hypot(tx - bx, ty - by) || 1;
    const ux = (tx - bx) / d;
    const uy = (ty - by) / d;
    const wear = 1 - sim.legsLeft / 8;
    s.shade((bx + tx) / 2, (by + ty) / 2, 3.3, 0.5);
    s.limb(...this.local(0, -0.3), bx, by, 0.36, 0.28, INK, 1, 0.3);
    const rad = (2.3 + this.squash * 0.8) * (1 + breath) * (0.8 + 0.2 * this.open);
    s.spool(bx, by, tx, ty, rad, BONE, this.spin, this.gold, wear * 0.72 - 0.05, sim.larva.tension);
    // The turns going on at the top of the spool, from the line she hangs by.
    if (this.line.parted < 0) {
      for (let j = 0; j < 3; j++) {
        let qx = tx;
        let qy = ty;
        let front = true;
        for (let i = 1; i <= 7; i++) {
          const u = 1 - i * 0.042;
          const a = this.spin + j * 2.094 + i * 0.5;
          const r = rad * Math.pow(u, 0.66) * Math.pow(1 - u, 0.6) * 1.9 * Math.sin(a) * 0.98;
          const x = bx + ux * d * u - uy * r;
          const y = by + uy * d * u + ux * r;
          const f = Math.cos(a) > -0.1;
          if (f && front) s.line(qx, qy, x, y, 0.05, 0.05, mix3(BONE, PALE, 0.4), 0.95);
          front = f;
          qx = x;
          qy = y;
        }
      }
    }
    // Spinnerets, kneading the line in.
    for (const o of [-1.4, -0.5, 0.5, 1.4]) {
      const v = o * 0.15;
      const k = 0.1 * Math.sin(this.spin * 1.5 + o * 2);
      const lx = tx - ux * 0.42 - uy * v * 1.5;
      const ly = ty - uy * 0.42 + ux * v * 1.5;
      const mx = tx + ux * (0.16 + k) - uy * v * 1.7;
      const my = ty + uy * (0.16 + k) + ux * v * 1.7;
      s.limb(lx, ly, mx, my, 0.17, 0.11, INK, 1, 0.3);
      s.limb(mx, my, tx + ux * (0.52 + k) - uy * v * 0.55, ty + uy * (0.52 + k) + ux * v * 0.55, 0.11, 0.05, INK, 1, 0.3);
    }
    if (this.gold > 0.02) s.glow((bx + tx) / 2, (by + ty) / 2, 3.4, GOLD, this.gold * 0.16);
  }

  drawFront(s: ShapeBatch, sim: Sim): void {
    const w = sim.weaver;
    const wind = sim.windingUp;
    const link = (P: (x: number, y: number) => [number, number]) =>
      (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, rim = 1, gloss = 0.5): void => {
        const a = P(x0, y0);
        const b = P(x1, y1);
        s.limb(a[0], a[1], b[0], b[1], r0 * B, r1 * B, INK, rim, gloss);
      };
    const P = (x: number, y: number): [number, number] => this.local(x, y);
    const H = (x: number, y: number): [number, number] => this.face(x, y);
    const limb = link(P);
    const hlimb = link(H);
    s.shade(this.cx, this.cy, 2.6, 0.5);
    for (let i = 0; i < 8; i++) {
      const [hx, hy] = HIP[PAIR(i)] as readonly [number, number];
      limb(SIDE(i) * hx * 0.5, hy * 0.7, SIDE(i) * hx, hy, 0.4, 0.3, 0.9, 0.3);
    }
    // The forelegs come out from under the shield and over everything else.
    for (const i of [0, 4]) this.one(s, sim, i);
    // Broad carapace, grooved outward from the middle.
    limb(-0.28, -0.42, 0.28, -0.42, 0.78, 0.78, 1.0, 0.25);
    limb(-0.3, 0.12, 0.3, 0.12, 0.92, 0.92, 1.0, 0.45);
    for (let i = 0; i < 8; i++) {
      const o = SIDE(i);
      const [hx, hy] = HIP[PAIR(i)] as readonly [number, number];
      const a = P(o * 0.1, -0.12);
      const b = P(o * hx * 0.86, hy * 0.92 - 0.04);
      s.line(a[0], a[1], b[0], b[1], 0.05, 0.02, [0.002, 0.002, 0.004], 0.8);
      s.line(a[0], a[1] - 0.05, b[0], b[1] - 0.05, 0.016, 0.008, [0.11, 0.12, 0.14], 0.55);
    }
    hlimb(0, 0.66, 0, 1.2, 0.8, 0.74, 0.95, 0.16);
    const f0 = P(0, 0.2);
    const f1 = H(0, 0.95);
    s.line(f0[0], f0[1], f1[0], f1[1], 0.045, 0.008, [0.002, 0.002, 0.004], 0.7);

    // Palps hold your line; hand over hand when she hauls.
    this.hands.forEach((h, i) => {
      const o = i ? 1 : -1;
      const a = H(o * 0.56, 1.2);
      const e = H(o * 1.12, 1.82);
      const far = clamp((Math.hypot(h.x - a[0], h.y - a[1]) - 1.9) / 2, 0, 1);
      const ex = lerp(e[0], (a[0] + h.x) / 2 + (e[0] - a[0]) * 0.35, far);
      const ey = lerp(e[1], (a[1] + h.y) / 2, far);
      s.limb(a[0], a[1], ex, ey, 0.19, 0.15, INK, 1.0, 0.3);
      s.limb(ex, ey, h.x, h.y, 0.15, 0.055, INK, 1.0, 0.3);
    });
    // Jaws.
    const gape = wind === "spit" ? 0.12 + 0.26 * (w.modeTime / w.modeLength) : sim.clawing || w.mode === "stagger" ? 0.3
      : (wind && wind !== "weave") || w.mode === "wake" ? 0.18 : w.mode === "bitten" ? 0.16 + 0.12 * Math.sin(this.t * 19) : this.jaw() * 0.2;
    for (const o of [-1, 1]) {
      hlimb(o * 0.25, 1.62, o * (0.31 + gape), 2.02, 0.29, 0.2, 1.1, 0.6);
      const a = H(o * (0.33 + gape), 2.06);
      const m = H(o * (0.3 + gape), 2.36);
      const b = H(o * (0.08 + gape * 0.6), 2.56);
      s.limb(a[0], a[1], m[0], m[1], 0.12, 0.08, [0.2, 0.17, 0.15], 0.9, 0.6, 0.05);
      s.limb(m[0], m[1], b[0], b[1], 0.08, 0.012, [0.42, 0.36, 0.3], 0.9, 0.6, 0.1);
    }
    this.drawEyes(s, sim, H);
    // A hood over each eye gives the stare a temper, or takes it away.
    const kind = this.kindness(sim);
    for (const o of [-1, 1]) {
      const k = this.menace * 0.07 - kind * 0.05;
      hlimb(o * 0.1, 1.4 + k, o * 0.4, 1.24 + kind * 0.03, 0.055, 0.085, 1.2, 0.5);
      hlimb(o * 0.4, 1.24 + kind * 0.03, o * 0.68, 1.16 + kind * 0.1, 0.085, 0.05, 1.2, 0.5);
    }

    if (wind === "spit") {
      // A bead of silk swells in her jaws: hit it before it leaves.
      const k = w.modeTime / w.modeLength;
      const [gx, gy] = H(0, 2.42);
      const r = 0.12 + 0.36 * k + Math.sin(this.t * 40) * 0.02 * k;
      s.glow(gx, gy, 0.8 + 1.9 * k, GOLD, 0.5 * k);
      s.ball(gx, gy, r, PALE, 0.3, 0.2, 0.7 + k);
    }
  }

  private kindness(sim: Sim): number {
    const m = sim.weaver.mode;
    return m === "kept" || m === "hang" || m === "fall" ? 1 : m === "perch" ? 0.4 + 0.6 * this.tired(sim) : 0;
  }

  private drawEyes(s: ShapeBatch, sim: Sim, P: (x: number, y: number) => [number, number]): void {
    const w = sim.weaver;
    const l = sim.larva;
    // Where you are, as her head sees it; or the leg she has just felt go.
    let gx = l.x - this.cx;
    let gy = l.y - this.cy;
    if (this.notice > 0.75) {
      const k = (this.legs[this.noticed] as Leg).knee;
      gx = k[0] - this.cx;
      gy = k[1] - this.cy;
    }
    const a = this.roll + this.head;
    const d = Math.max(6, Math.hypot(gx, gy));
    const lookX = ((gx * Math.cos(a) + gy * Math.sin(a)) / d) * 0.055;
    const lookY = ((gx * Math.sin(a) - gy * Math.cos(a)) / d) * 0.035;
    const tired = this.tired(sim);
    const doze = w.mode === "kept" ? ease(clamp((w.modeTime - 2.8) / 1.4, 0, 1)) : 0;
    const shut = w.mode === "sleep" ? 0.93 : Math.max(this.blink, this.dim * 0.55, tired * 0.32 * (1 - this.menace), doze);
    const calm: Rgb = mix3([0.72, 0.78, 0.74], [0.95, 0.82, 0.62], this.kindness(sim) * 0.7);
    const col = mix3(calm, RED, this.menace);
    const power = (0.42 + this.menace * 0.75) * (1 - this.dim * 0.8);
    for (const [ex, ey, r] of [
      [0.21, 1.5, 0.165], [0.52, 1.3, 0.105], [0.19, 1.06, 0.06], [0.42, 0.86, 0.052]
    ] as const) {
      for (const o of [-1, 1]) {
        const [x, y] = P(o * ex, ey);
        s.ball(x, y, r * 1.36, [0.004, 0.004, 0.006], 0.35, 0.5);
        if (shut > 0.9) {
          const p = P(o * ex - r * 0.7, ey);
          const q = P(o * ex + r * 0.7, ey);
          s.line(p[0], p[1], q[0], q[1], 0.014, 0.014, BONE, 0.35);
          continue;
        }
        const [ix, iy] = P(o * ex + lookX * (r / 0.15), ey + lookY);
        const open = 1 - shut;
        s.limb(ix - r * 0.35 * (1 - open), iy, ix + r * 0.35 * (1 - open), iy, r * open, r * open, col, 0, 0, power);
        if (r > 0.09) s.ball(ix + 0.03, iy + r * 0.38, r * 0.24, PALE, 0, 0, 1.4 * open);
        if (this.menace > 0.05) s.glow(ix, iy, r * 4.4, RED, this.menace * 0.2);
      }
    }
  }

  drawSevered(s: ShapeBatch): void {
    for (const leg of this.severed) {
      const [a, b, c, d] = leg.pts as unknown as [Pt, Pt, Pt, Pt];
      const g = Math.max(0, 1 - leg.t * 0.7);
      drawLeg(s, [a.x, a.y], [b.x, b.y], [c.x, c.y], d.x, d.y, { hurt: 0, flash: 0, claw: 0, side: 1, size: 1, grip: 0, rope: false });
      s.ball(a.x, a.y, 0.28, GOLD, 0, 0, g * 1.5);
      s.glow(a.x, a.y, 1.3, GOLD, g * 0.7);
    }
  }
}
