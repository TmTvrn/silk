/** Finds a foot something to stand on, within comfortable reach, and out of the way of the others. */
import { clamp01, distance } from "../../../shared/math.ts";
import type { Sim } from "../../../sim/sim.ts";
import { ARENA } from "../../../sim/tuning.ts";
import { REACH } from "../anatomy.ts";
import type { Bar } from "./holds.ts";
import { BACK_TILE, DOORWAY, HOLDS, LANDING_TOP, RAILS_TILE } from "./holds.ts";

/** Where on the building, how fast that goes past next to the walls, and which way it runs. */
export interface Hold {
  x: number;
  y: number;
  pace: number;
  tx: number;
  ty: number;
}

/** What a leg is looking for. */
export interface Search {
  hipX: number;
  hipY: number;
  pair: number;
  side: -1 | 1;
  /** Where the foot would like to be. */
  x: number;
  y: number;
  /** How far the near wall will sink while it stands there. */
  drift: number;
  /** The angles of its neighbours, front and back: legs are not to cross. */
  front: number;
  back: number;
}

/** As the layers are hung in hotel.ts: how fast each goes past, and where its sill is when she is level with a landing. */
const BACK = 0.62;
const RAILS = 0.86;
const SILL = -9.4;

/** How far round from straight out each pair is happy to reach: down toward you is negative. */
const ARC: readonly (readonly [number, number])[] = [[-1.5, -0.25], [-0.9, 0.5], [0.5, 1.42], [0.6, 1.9]];
const APART = 0.34;

/** From straight out to the side, turning upward. */
export const angleOf = (side: number, dx: number, dy: number): number => Math.atan2(dy, side * dx);

interface Stretch {
  floor: number;
  /** World height of its landing, before any scrolling. */
  origin: number;
}

export class Footing {
  /** The floor she is on, and the one before while some of it is still about. */
  private here: Stretch = { floor: -1, origin: 0 };
  private below: Stretch | null = null;
  private scroll = 0;
  private best = Infinity;
  private readonly found: Hold = { x: 0, y: 0, pace: 1, tx: 0, ty: 1 };

  /** Keeps up with the building just as hotel.ts does. */
  update(sim: Sim): void {
    const origin = sim.landing + sim.scroll;
    const { here } = this;
    this.scroll = sim.scroll;
    if (here.floor !== sim.floor || origin > here.origin + 2) {
      this.below = here.floor < 0 ? null : here;
      this.here = { floor: sim.floor, origin };
    } else if (origin < here.origin - 2) here.origin = origin;
  }

  /** The best there is, or null if there is nothing within reach. What comes back is only good until the next search. */
  find(s: Search): Hold | null {
    this.best = 9;
    const wall = s.side * (ARENA.HALF_WIDTH - 0.02);
    this.consider(s, wall, s.y - 14, wall, s.y + 14, 1, 0);
    const back = this.sill(this.here, BACK);
    const rails = this.sill(this.here, RAILS);
    this.tiles(s, this.here, back + LANDING_TOP, Infinity, rails, Infinity);
    if (this.below) this.tiles(s, this.below, -Infinity, back, -Infinity, rails);
    if (Math.abs(back + 8 - s.hipY) < 24) for (const [x0, y0, x1, y1] of DOORWAY) this.consider(s, x0, back - y0, x1, back - y1, BACK, 0);
    return this.best < 9 ? this.found : null;
  }

  private sill(at: Stretch, pace: number): number {
    return SILL + (at.origin - this.scroll) * pace;
  }

  private tiles(s: Search, at: Stretch, backFrom: number, backTo: number, railsFrom: number, railsTo: number): void {
    const { back, rails } = HOLDS[at.floor] ?? { back: [], rails: [] };
    this.tile(s, back, this.sill(at, BACK), BACK_TILE, BACK, backFrom, backTo, 0.7);
    this.tile(s, rails, this.sill(at, RAILS), RAILS_TILE, RAILS, railsFrom, railsTo, 0);
  }

  private tile(s: Search, bars: readonly Bar[], sill: number, height: number, pace: number, from: number, to: number, dear: number): void {
    const lo = Math.max(from, s.hipY - 11);
    const hi = Math.min(to, s.hipY + 11);
    if (lo >= hi) return;
    for (let top = sill + height * Math.ceil((lo - sill) / height); top - height < hi; top += height) {
      for (const [x0, y0, x1, y1] of bars) {
        const a = top - y0;
        const b = top - y1;
        if (Math.max(a, b) < lo || Math.min(a, b) > hi) continue;
        if (x0 === x1) this.consider(s, x0, Math.min(Math.max(a, lo), hi), x1, Math.min(Math.max(b, lo), hi), pace, dear);
        else if (a > lo && a < hi && b > lo && b < hi) this.consider(s, x0, a, x1, b, pace, dear);
      }
    }
  }

  /** Tries the nearest point to where the foot would like to be, and those at an easy stretch. `dear` is what being further off costs. */
  private consider(s: Search, x0: number, y0: number, x1: number, y1: number, pace: number, dear: number): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l = distance(dx, dy) || 1e-3;
    const want = Math.atan2(s.y - s.hipY, s.x - s.hipX);
    const easy = (REACH[s.pair] as number) * 0.7;
    for (let k = -2; k <= 1; k++) {
      const a = want + (k + 0.5) * 0.4;
      const px = k < -1 ? s.x : s.hipX + Math.cos(a) * easy;
      const py = k < -1 ? s.y : s.hipY + Math.sin(a) * easy;
      const u = clamp01(((px - x0) * dx + (py - y0) * dy) / (l * l));
      const x = x0 + dx * u;
      const y = y0 + dy * u;
      const c = this.cost(s, x, y, y - s.drift * pace) + dear;
      if (c >= this.best) continue;
      this.best = c;
      const to = this.found;
      to.x = x;
      to.y = y;
      to.pace = pace;
      to.tx = dx / l;
      to.ty = dy / l;
    }
  }

  /** How much she would mind standing there, now and when it has sunk to `later`. */
  private cost(s: Search, x: number, y: number, later: number): number {
    const dx = x - s.hipX;
    if (s.side * dx < 0.4) return Infinity;
    const reach = REACH[s.pair] as number;
    const near = Math.min(distance(dx, y - s.hipY), distance(dx, later - s.hipY)) / reach;
    const far = Math.max(distance(dx, y - s.hipY), distance(dx, later - s.hipY)) / reach;
    if (far > 0.99) return Infinity;
    const middle = angleOf(s.side, dx, (y + later) / 2 - s.hipY);
    const [lo, hi] = ARC[s.pair] as readonly [number, number];
    return distance(x - s.x, y - s.y) * 0.55
      + Math.max(0, far - 0.88) * 30 + Math.max(0, 0.56 - near) * 22
      + (Math.max(0, lo - middle) + Math.max(0, middle - hi)) * 9
      + (Math.max(0, s.front + APART - middle) + Math.max(0, middle + APART - s.back)) * 7;
  }
}
