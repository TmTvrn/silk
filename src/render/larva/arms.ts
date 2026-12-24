/** Two small arms, and everything they are for: your line first, then the wall, then whatever hurts. */
import { clamp01, damp, distance, ease, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Larva, LarvaState } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Pose } from "./anatomy.ts";
import { radiusAt, shedding } from "./anatomy.ts";

/** How far they reach. */
const LENGTH = 0.52;

/** What it would do with its hands if they were its own. */
export interface Hands {
  effort: number;
  /** 0 to 1 each: waving, rubbing its head, one in the air, both flung out in a stretch. */
  wave: number;
  rub: number;
  cheer: number;
  yawn: number;
  side: number;
  /** Where on the wall or the lantern the one it can spare is, from the middle of the head, and how surely it is up to it. */
  prop: Point;
  propped: number;
  /** Rolled up, 0 to 1. */
  rolled: number;
  /** One to its brow, for somebody who has lifted his hat. */
  salute: number;
}

export type Arm = -1 | 1;
interface Goal extends Point {
  /** It has hold of your line. */
  held: boolean;
}
const goal: Goal = { x: 0, y: 0, held: false };
const reach = (x: number, y: number): void => {
  goal.x = x;
  goal.y = y;
};

export class Arms {
  /** Where the hands are, from the middle of the head: the one toward the negative side of `across`, then the other. */
  readonly hands: readonly [Point, Point] = [{ x: -0.1, y: 0.6 }, { x: 0.1, y: 0.6 }];
  /** Where your line comes to, from the same place. */
  readonly grip: Point = { x: 0, y: 0 };
  private free: Arm = 1;
  /** Which hand that is, if either has hold of it. */
  holder: Arm | 0 = 0;
  /** Whether each is on your line, in the same order as the hands. */
  readonly onLine: [boolean, boolean] = [false, false];

  /** `line` is which way your line leaves you. */
  update(sim: Sim, line: Point, will: Hands, t: number, dt: number): void {
    const l = sim.larva;
    if (l.state === "air" && Math.abs(l.vx) > 7) this.free = l.vx > 0 ? 1 : -1;
    else if (l.state === "cling") this.free = l.side < 0 ? -1 : 1;
    let gx = 0;
    let gy = 0;
    this.holder = 0;
    for (const arm of ARMS) {
      goal.held = false;
      this.aim(arm, sim, line, will, t);
      const hand = this.hands[arm > 0 ? 1 : 0];
      this.onLine[arm > 0 ? 1 : 0] = goal.held;
      const k = damp(goal.held ? 34 : will.propped > 0.5 && arm === this.free ? 60 : 20, dt);
      hand.x += (goal.x - hand.x) * k;
      hand.y += (goal.y - hand.y) * k;
      // The line comes to whichever hand is higher up it.
      if (goal.held && distance(goal.x, goal.y) > distance(gx, gy)) {
        gx = goal.x;
        gy = goal.y;
        this.holder = arm;
      }
    }
    const k = damp(34, dt);
    this.grip.x += (gx - this.grip.x) * k;
    this.grip.y += (gy - this.grip.y) * k;
  }

  private aim(arm: Arm, sim: Sim, line: Point, will: Hands, t: number): void {
    const l = sim.larva;
    const mine = arm === this.free;
    const onLine = (far: number): void => {
      reach(line.x * far, line.y * far);
      goal.held = true;
    };
    // Both arms round its own knees.
    if (will.rolled > 0.35) return reach(arm * 0.14 + 0.1, -0.5);
    if (sim.reeling) return onLine(0.48 + arm * 0.22 * Math.sin(t * 15));
    if (sim.act === "sleep") return mine ? reach(arm * 0.3, -0.16) : onLine(0.58);
    if (l.moult > 0 && l.state === "air") return this.struggle(arm, l, onLine, t);
    const special = POSES[l.state];
    if (special) return special(arm, sim, line, onLine, t);
    if (mine && will.salute > 0.1) return reach(arm * 0.26, 0.4);
    if (l.state === "cling") {
      // One hand for the wall, until it takes both.
      if (mine && will.propped > 0.3 && l.slime === 0) return reach(will.prop.x, will.prop.y);
      return onLine(mine ? 0.6 + will.effort * 0.12 : 0.68 + will.effort * 0.24);
    }
    if (!mine) return onLine(0.6);
    if (will.rub > 0.1) return reach(arm * 0.2 + 0.13 * Math.sin(t * 15), 0.36 + 0.05 * Math.cos(t * 15));
    if (will.cheer > 0.1) return reach(arm * 0.4, 0.36 + 0.34 * will.cheer);
    if (will.yawn > 0.1) return reach(arm * 0.64, 0.4);
    if (will.wave > 0.1) return reach(arm * (0.54 + 0.12 * Math.sin(t * 13)), 0.46 + 0.05 * Math.sin(t * 13));
    const swing = clamp01((Math.abs(l.vx) - 6) / 7);
    if (swing > 0) return reach(arm * lerp(0.5, 0.76, swing), lerp(-0.12, 0.16, swing));
    onLine(0.5);
  }

  /** Hauling itself out of its own skin by the line, and then as wide as they will go. */
  private struggle(arm: Arm, l: Larva, onLine: (far: number) => void, t: number): void {
    const shed = shedding(l);
    if (shed > 0.8 && shed < 0.93) reach(arm * 0.66, 0.42);
    else onLine((arm === this.free ? 0.5 : 0.62) + 0.09 * Math.sin(t * 9 + arm) * ease((shed - 0.3) / 0.05) * (1 - ease((shed - 0.7) / 0.05)));
  }

  /** From the cheeks, soft and short. */
  draw(s: ShapeBatch, pose: Pose, colour: Rgb): void {
    const { crown, segments, skin } = pose;
    const head = segments[0] as Point;
    const R = radiusAt(pose, 0);
    const most = LENGTH * skin.head;
    for (const arm of ARMS) {
      const hand = this.hands[arm > 0 ? 1 : 0];
      const ax = head.x + crown.x * R * 0.3 + crown.y * R * 0.74 * arm;
      const ay = head.y + crown.y * R * 0.3 - crown.x * R * 0.74 * arm;
      let dx = head.x + hand.x * skin.head - ax;
      let dy = head.y + hand.y * skin.head - ay;
      const d = distance(dx, dy) || 1;
      // They are only so long, except for your line: they never let go of that.
      const k = this.onLine[arm > 0 ? 1 : 0] ? 1 : Math.min(1, most / d);
      dx *= k;
      dy *= k;
      // Bowed outward, the more so the less they are stretched.
      const bow = 0.34 * Math.max(0, 1 - (d * k) / most) + 0.07;
      const out = (-dy * crown.y - dx * crown.x) * arm >= 0 ? 1 : -1;
      const ex = ax + dx * 0.52 - dy * bow * out;
      const ey = ay + dy * 0.52 + dx * bow * out;
      s.tube(ax, ay, ex, ey, 0.092, 0.078, colour, 0.4, 0, 0.08);
      s.limb(ex, ey, ax + dx, ay + dy, 0.078, 0.06, colour, 0.4, 0, 0.08);
    }
  }
}

export const ARMS = [-1, 1] as const;

type Posing = (arm: Arm, sim: Sim, line: Point, onLine: (far: number) => void, t: number) => void;

const POSES: Partial<Record<LarvaState, Posing>> = {
  /** Both fists first. */
  fling(arm, { larva: l }) {
    const v = distance(l.vx, l.vy) || 1;
    reach((l.vx * 0.7 + l.vy * 0.12 * arm) / v, (l.vy * 0.7 - l.vx * 0.12 * arm) / v);
  },
  /** One fist first, and the other back along its side. */
  soar(arm, { larva: l }) {
    const v = distance(l.vx, l.vy) || 1;
    const [on, off] = arm > 0 ? [0.78, 0.12] : [-0.42, 0.5];
    reach((l.vx * on + l.vy * off * arm) / v, (l.vy * on - l.vx * off * arm) / v);
  },
  zip(arm, { larva: l }) {
    reach(l.side * (arm > 0 ? 0.74 : 0.6), 0.05 * arm);
  },
  tumble(arm, _sim, _line, _onLine, t) {
    const a = t * 13 * arm;
    reach(Math.cos(a) * 0.62, Math.sin(a) * 0.58);
  },
  hauled(arm, _sim, _line, onLine) {
    onLine(arm > 0 ? 0.8 : 0.68);
  },
  bite(arm, { larva: l, weaver: w }) {
    const dx = w.x - l.x;
    const dy = w.y - l.y;
    const d = distance(dx, dy) || 1;
    reach((dx * 0.46 + dy * 0.42 * arm) / d, (dy * 0.46 - dx * 0.42 * arm) / d);
  },
  /** One still reaching for where the line was. */
  dead(arm, { larva: l }) {
    const k = 1 - ease((l.stateTime - 0.35) / 0.5);
    if (arm > 0) reach(0.12 + 0.3 * (1 - k), -0.1 + 1.0 * k);
    else reach(-0.5, 0.12 + 0.2 * k);
  },
  /** One hand for her, and one for the beam, until she needs both. Its head hangs down here, so its left is on the right. */
  anchor(arm, { larva: l }, line, onLine) {
    if (arm < 0) return onLine(0.66);
    const both = ease(l.tension * 4);
    reach(lerp(-0.42, line.x * 0.46 - 0.16, both), lerp(0.34, line.y * 0.46, both));
  },
  /** Open, and empty. */
  free(arm, { larva: l }, line) {
    const k = ease(l.stateTime / 0.7);
    reach(lerp(line.x * 0.6, -arm * 0.5, k), lerp(line.y * 0.6, -0.42, k));
  }
};
