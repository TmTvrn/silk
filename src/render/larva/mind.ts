/** What it is looking at, and what it makes of it. Small, brave, sleepy and curious, and it cannot hide any of that. */
import { clamp, clamp01, damp, distance, ease, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA, LINE } from "../../sim/tuning.ts";
import { singed } from "../weaver/daylight.ts";
import { shedding } from "./anatomy.ts";
import type { Bearing } from "./bearing.ts";
import type { Manners } from "./manners.ts";

/** How long it is pleased with itself, and how long its head hurts. */
const PRIDE = 1.15;
const SORE = 1.5;
const BLINK = 0.15;
/** How quickly its face changes. */
const QUICK = 15;

/** A face, as numbers. */
interface Look {
  /** How open its eyes are: 1 is wide awake, more is alarm. */
  open: number;
  /** Brows: -1 worried, 1 fierce. */
  brow: number;
  /** Shut for the pleasure of it, and screwed up tight, 0 to 1. */
  joy: number;
  wince: number;
}

export class Mind implements Look {
  open = 0;
  brow = 0;
  joy = 0;
  wince = 0;
  /** Which way it is looking, about a unit long. */
  readonly gaze: Point = { x: 0, y: 1 };
  /** 1 shut. */
  blink = 0;
  /** The room is still going round, 0 to 1. */
  giddy = 0;
  private swim = 0;
  private pride = 0;
  private sore = 0;
  private pain = 0;
  private untilBlink = 2;
  private blinking = BLINK;

  clear(): void {
    this.pride = this.sore = this.pain = 0;
    this.gaze.x = 0;
    this.gaze.y = 1;
  }
  /** That went well. */
  gloat(): void {
    this.pride = PRIDE;
    this.sore = 0;
  }
  hurt(): void {
    this.pain = 0.4;
    this.sore = SORE;
    this.pride = 0;
  }

  /** Pleased with itself, once it has got its breath back, 0 to 1. */
  get gloating(): number {
    return this.pride <= 0 ? 0 : Math.sin(clamp01((PRIDE - this.pride - 0.2) / (PRIDE - 0.2)) * Math.PI);
  }
  /** Rubbing its head, 0 to 1. */
  get rubbing(): number {
    return this.sore <= 0 ? 0 : ease((SORE - this.sore - 0.4) / 0.15) * ease(this.sore / 0.15);
  }

  /** `glance` is where it would look, if it has nothing better to do, -1 to 1 across; `b` is how it is carrying itself. */
  update(sim: Sim, head: Point, glance: number, manners: Manners, b: Bearing, dt: number): void {
    this.pride = Math.max(0, this.pride - dt);
    this.sore = Math.max(0, this.sore - dt);
    this.pain = Math.max(0, this.pain - dt);
    const to = this.feel(sim, manners, b);
    const k = damp(QUICK, dt);
    this.open += (to.open - this.open) * k;
    this.brow += (to.brow - this.brow) * k;
    this.joy += (to.joy - this.joy) * k;
    this.wince += (to.wince - this.wince) * damp(to.wince > this.wince ? 60 : 9, dt);
    this.lookTo(sim, head, glance, manners, dt);
    this.blinkNow(sim, dt);
  }

  private feel(sim: Sim, manners: Manners, { yawn, grip }: Bearing): Look {
    const { larva: l, weaver: w } = sim;
    face.open = 1;
    face.brow = face.joy = face.wince = 0;
    if (sim.act === "sleep") face.open = 0.05;
    else if (this.pain > 0 || l.state === "tumble") face.wince = 1;
    else if (l.moult > 0) feelMoult(shedding(l));
    else if (yawn > 0.3) face.joy = 1;
    else FEELINGS[l.state]?.(sim);
    if (this.giddy > 0.2) {
      face.open = 0.62;
      face.brow = -0.45;
    }
    if (l.state === "cling") {
      const set = HOLDING[grip.charge];
      face.open = set.open;
      face.brow = set.brow;
      face.wince = set.wince;
      // It can feel that coming, all the way down the line.
      if (w.mode === "yankWindup") {
        const near = w.modeTime / w.modeLength;
        face.open = near < 0.66 ? 1.3 : 0.4;
        face.brow = near < 0.66 ? -0.9 : 1;
      }
      if (l.strainTime > LINE.GRIP_TIME * 0.6) face.wince = 1;
    }
    if (sim.phase === "fall" && this.pain <= 0) {
      // All eyes; and with a wall in its hands, until that gets hot, all teeth.
      const held = l.state === "cling";
      face.open = held ? 0.8 : 1.4;
      face.brow = held ? 1 : -0.9;
      face.joy = 0;
      face.wince = held && l.tension > 0.55 ? 1 : 0;
    }
    if (singed(sim) > 0.1) {
      face.open = 0.4;
      face.brow = -1;
    }
    if (l.slime > 0) {
      face.brow = -0.7;
      if (l.slimeTime < 0.2) face.wince = 1;
    }
    if (manners.pleased || (this.gloating > 0.1 && l.state === "air")) face.joy = 1;
    if (this.rubbing > 0.1) {
      face.open = 0.5;
      face.brow = -0.8;
    }
    return face;
  }

  private lookTo(sim: Sim, head: Point, glance: number, { look, who }: Manners, dt: number): void {
    const { gaze } = this;
    attend(sim, head);
    at.x = lerp(at.x, who.x, look);
    at.y = lerp(at.y, who.y, look);
    let x = at.x - head.x;
    let y = at.y - head.y;
    const d = distance(x, y) || 1;
    x = x / d + glance * 0.75;
    y = y / d - Math.abs(glance) * 0.25;
    if (this.giddy > 0) {
      this.swim += dt * 11;
      x = lerp(x, Math.cos(this.swim), this.giddy * 0.8);
      y = lerp(y, 0.35 + Math.sin(this.swim) * 0.7, this.giddy * 0.8);
    }
    const n = distance(x, y) || 1;
    // Eyes jump to a thing and then stay on it.
    const k = damp(18, dt);
    gaze.x += (x / n - gaze.x) * k;
    gaze.y += (y / n - gaze.y) * k;
  }

  /** Now and then, sometimes twice, and never while anything is about to happen. */
  private blinkNow(sim: Sim, dt: number): void {
    this.untilBlink -= dt;
    this.blinking += dt;
    const busy = sim.windingUp !== null || sim.larva.state === "fling" || sim.clawing;
    if (this.untilBlink < 0 && !busy) {
      this.untilBlink = Math.random() < 0.22 ? 0.24 : 1.6 + Math.random() * 3.6;
      this.blinking = 0;
    }
    const u = this.blinking / BLINK;
    this.blink = u >= 1 ? 0 : u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65;
  }
}

/** Written over each time it is asked, and never kept. */
const face: Look = { open: 1, brow: 0, joy: 0, wince: 0 };
const at: Point = { x: 0, y: 0 };

/** Itching, then pushing, then out; and then, slowly, looking at the world with new eyes. */
function feelMoult(shed: number): void {
  if (shed < 0.3) {
    face.open = 0.5;
    face.brow = -0.6;
    if (shed > 0.12) face.wince = 1;
  } else if (shed < 0.72) {
    face.wince = 1;
  } else if (shed < 0.92) face.joy = 1;
  else face.open = 1.15;
}

/** Holding on, step by step: at ease, set, gritted, and with its eyes shut. */
const HOLDING: readonly [Look, Look, Look, Look] = [
  { open: 0.95, brow: -0.05, joy: 0, wince: 0 },
  { open: 0.82, brow: 0.55, joy: 0, wince: 0 },
  { open: 0.5, brow: 1, joy: 0, wince: 0 },
  { open: 0.4, brow: 1, joy: 0, wince: 0.75 }
];

/** Everything but holding on, which is all in how hard. */
const FEELINGS: Partial<Record<Sim["larva"]["state"], (sim: Sim) => void>> = {
  air({ weaver: w }) {
    if (w.mode === "dropWindup" || w.mode === "drop") {
      face.open = 1.3;
      face.brow = -0.8;
    }
  },
  fling() {
    face.open = 0.72;
    face.brow = 1;
  },
  soar({ larva: l }) {
    if (l.power > 0.4 && l.stateTime > 0.1) face.joy = 1;
  },
  zip() {
    face.open = 0.6;
    face.brow = 0.8;
  },
  hauled() {
    face.open = 1.4;
    face.brow = -1;
  },
  bite(sim) {
    // Her claws are coming: let go.
    face.open = sim.clawing ? 1.4 : 0.5;
    face.brow = sim.clawing ? -1 : 1;
  },
  dead({ larva: l }) {
    // Not frightened any more. Only surprised, and then tired.
    face.open = 1.1 * (1 - ease((l.stateTime - 0.3) / 0.5));
  },
  anchor({ weaver: w }) {
    face.open = 0.95;
    face.brow = w.mode === "hang" ? -0.75 : 0;
  },
  free() {
    face.open = 0.85;
    face.brow = -0.8;
  }
};

/** Puts in `at` whatever matters most to it just now. */
function attend(sim: Sim, head: Point): void {
  const { larva: l, weaver: w, mouth: m } = sim;
  const go = (x: number, y: number): void => {
    at.x = x;
    at.y = y;
  };
  if (l.state === "soar" || l.state === "zip" || l.state === "fling") return go(head.x + l.vx, head.y + l.vy);
  if (sim.act === "sleep") return go(head.x - 0.4, head.y + 1);
  if (sim.act !== "fight") return go(w.x, w.y);
  if (l.moult > 0) return shedding(l) > 0.74 ? go(head.x - 1, head.y - 1.6) : go(m.x, m.y);
  // Her, whenever she is up to something.
  if (sim.windingUp || l.state === "bite" || l.state === "hauled" || w.mode === "drop") return go(m.x, m.y);
  for (const b of sim.bolts) if (distance(b.x - head.x, b.y - head.y) < 9) return go(b.x, b.y);
  for (const n of sim.thorns) if (n.side === l.side && l.state === "cling" && Math.abs(n.y - head.y) < 6.5) return go(n.side * ARENA.HALF_WIDTH, n.y);
  if (sim.lift && head.y > sim.lift.y && head.y - sim.lift.y < 9) return go(clamp(head.x, -6, 6), sim.lift.y);
  // Somebody. Somebody it knows.
  for (const c of sim.cocoons) if (!c.open && distance(c.x - head.x, c.y - head.y) < 6) return go(c.x, c.y);
  if (l.lanternId === 0) for (const b of sim.lanterns) if (distance(b.x - head.x, b.y - head.y) < 5) return go(b.x, b.y);
  go(m.x, m.y);
}
