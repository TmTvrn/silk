/**
 * What she is looking at. Her eyes get there first, in one jump, and her head
 * comes round after them. Mostly it is you. Now and then it is something else,
 * for a moment: a foot of hers, a thread, a door she thought she had shut.
 */
import { clamp, damp, ease } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { waltzBeat } from "../../sim/weaver/moves.ts";
import { sideOf, turnBetween } from "./anatomy.ts";
import { fallingOne, loomTime } from "./legs/last.ts";
import type { Leg } from "./legs/leg.ts";
import type { Posture } from "./posture.ts";
import type { Temper } from "./temper.ts";

/** Modes in which her mind can wander. */
const CALM = new Set(["perch", "prowl", "shift", "sleep", "hang"]);

export class Attention {
  /** Where her eyes are pointed, in the shaft. */
  readonly on: Point = { x: 0, y: 0 };
  /** Head on one side, then the other: she has all night. */
  private cock = 0;
  private nextCock = 1;
  /** Seconds of looking away left, and what at, measured from her. */
  private away = 0;
  private nextAway = 3;
  private readonly there: Point = { x: 0, y: 0 };

  update(sim: Sim, posture: Posture, temper: Temper, legs: readonly Leg[], t: number, dt: number): void {
    this.wander(sim, dt);
    const { larva: l, weaver: w } = sim;
    let to: Point;
    const { watches } = temper.manner ?? {};
    if (temper.staringAt !== null) to = kneeOf(legs, temper.staringAt);
    else if (watches && temper.mannerTime > watches.from && temper.mannerTime < watches.to) to = legs[watches.leg] ?? l;
    else if (this.away > 0) to = { x: posture.x + this.there.x, y: posture.y + this.there.y };
    else to = busyWith(sim, legs) ?? l;
    // One jump, and then still.
    const k = damp(w.mode === "stagger" ? 4 : 32, dt);
    this.on.x += (to.x - this.on.x) * k;
    this.on.y += (to.y - this.on.y) * k;

    const quick = temper.startled || w.mode === "bitten" ? 17 : w.mode === "perch" ? 6.5 : 10;
    posture.head.to(this.turn(posture, sim, temper, t), dt, quick, w.mode === "stagger" ? 0.3 : 0.66);
  }

  private wander({ weaver: w }: Sim, dt: number): void {
    this.nextCock -= dt;
    if (this.nextCock < 0) {
      this.nextCock = 1.2 + Math.random() * 2.6;
      this.cock = (this.cock > 0 ? -1 : 1) * (0.12 + Math.random() * 0.22);
    }
    this.away = CALM.has(w.mode) ? this.away - dt : 0;
    this.nextAway -= dt;
    if (this.nextAway > 0) return;
    this.nextAway = 3.5 + Math.random() * 5;
    this.away = 0.5 + Math.random() * (w.mode === "perch" ? 1.1 : 0.4);
    this.there.x = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 4);
    this.there.y = -5 + Math.random() * 12;
    // Hanging there, there is only you, and the light behind you that she was so afraid of.
    if (w.mode === "hang") Object.assign(this.there, { x: 0, y: 22 });
  }

  private turn(posture: Posture, sim: Sim, temper: Temper, t: number): number {
    const { weaver: w } = sim;
    if (w.mode === "sleep") return 0.05 * Math.sin(t * 0.7);
    if (temper.staringAt !== null) return sideOf(temper.staringAt) * 0.75;
    const at = clamp(turnBetween(posture.roll, Math.atan2(this.on.x - w.x, w.y - this.on.y)) * 0.5, -0.45, 0.45);
    switch (w.mode) {
      case "perch":
        return at * 0.8 + this.cock;
      case "weave":
        return -sim.mind.weaveFrom * 0.6;
      case "weaveWindup":
        // Over her shoulder, at her work.
        return sim.mind.weaveFrom * 0.55 + Math.sin(t * 5) * 0.06;
      case "waltz":
        // Her eyes shut, very nearly, and her head going with it.
        return sim.mind.weaveFrom * ([0.3, -0.3, 0.5][waltzBeat(sim).n] as number);
      case "swallow":
        return 0.08 * Math.sin(w.modeTime * 40);
      case "bitten":
        return Math.sin(t * 21) * 0.24;
      case "stagger":
        return 0.5 * Math.sin(w.modeTime * 3.4 + 0.6);
      case "dropped":
        return at * 0.5 + 0.16 * Math.sin(w.modeTime * 2.6);
      case "dangles":
        // As far round as her neck goes, to see what you are doing up there.
        return at * 1.5;
      case "heaves":
        return 0.14 * Math.sin(t * 31);
      case "stills":
        // On one side, the way you would look at a word you had forgotten.
        return at + 0.3 * ease(w.modeTime);
      case "basks":
        return at * 0.7 + 0.16 * Math.sin(t * 0.6);
      case "kept":
        return this.cock * 0.6;
      default:
        return at;
    }
  }
}

/** Something that matters more to her than you do. */
function busyWith(sim: Sim, legs: readonly Leg[]): Point | null {
  const { mode, modeTime } = sim.weaver;
  if (mode === "reaches") return fallingOne(sim);
  if (mode !== "works") return null;
  // Her work, whichever hand it is in; and what became of the last one, for a moment.
  const { from, since, sense } = loomTime(sim);
  return !sense || modeTime < 0.3 ? null : legs[(from < 0) === (since < 1.1) ? 3 : 7] ?? null;
}

function kneeOf(legs: readonly Leg[], i: number): Point {
  const [x, y] = (legs[i] as Leg).knee;
  return { x, y };
}
