/**
 * The people of the Hotel Mori: everyone who lives in the back wall of the
 * shaft, on whichever floors are in sight. They are lit and dimmed with the
 * wall, and stand between it and everything that matters. Nothing they do can
 * reach you, and nothing you do is any help to them.
 */
import { retain } from "../../shared/lists.ts";
import type { EventHandlers, SimEvent } from "../../sim/events.ts";
import { dispatch } from "../../sim/events.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Compositor } from "../engine/compositor.ts";
import type { GL } from "../engine/gl.ts";
import { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Stretch } from "../hotel/hotel.ts";
import { LANDING } from "../hotel/shaft/landing.ts";
import { householdOf } from "./household.ts";
import type { Tenant } from "./tenant.ts";
import { NEAR_WALL, STOREY_HEIGHT } from "./tenant.ts";
import { Watch } from "./watch.ts";

/** How much of it there is between them and you: as much as in front of the wall itself. */
const AIR = 0.36;
/** What can be felt through the walls, 0 to 1. */
const JOLTS: EventHandlers<[feel: (k: number) => void]> = {
  land: (_e, feel) => feel(1),
  leg: (_e, feel) => feel(0.9),
  duel: (_e, feel) => feel(0.7),
  half: (_e, feel) => feel(0.6),
  crush: (_e, feel) => feel(0.5),
  lift: (_e, feel) => feel(0.5),
  hit: (e, feel) => feel(0.12 * e.damage)
};

interface Storey {
  floor: number;
  n: number;
  /** World height of its ledge; and of the sill below it, and of the next. */
  y: number;
  foot: number;
  top: number;
  who: readonly Tenant[];
  seen: boolean;
}

export class Tenants {
  private readonly watch = new Watch();
  private readonly shapes: ShapeBatch;
  private readonly storeys: Storey[] = [];
  private jolt = 0;

  private low = 0;
  private high = 0;

  /** `shapes` is whatever the rest of the scene is drawn with. */
  constructor(gl: GL, shapes: ShapeBatch) {
    this.shapes = new ShapeBatch(gl, 2000, shapes);
  }

  clear(): void {
    this.storeys.length = 0;
    this.jolt = 0;
  }

  on(event: SimEvent): void {
    dispatch(JOLTS, event, (k) => (this.jolt = Math.max(this.jolt, k)));
  }

  /** `stretches` is what can be seen of the back wall, and `view` the window. Time here is time in the room. */
  update(sim: Sim, stretches: readonly Stretch[], view: Float32Array, reduced: boolean, dt: number): void {
    const { storeys, watch } = this;
    this.low = (view[1] as number) - (view[3] as number);
    this.high = (view[1] as number) + (view[3] as number);
    const low = this.low - 2;
    const high = this.high + 2;
    for (const s of storeys) s.seen = false;
    for (const { floor, foot, top } of stretches) {
      for (let n = Math.max(1, Math.floor((low - foot) / STOREY_HEIGHT)); foot + n * STOREY_HEIGHT < Math.min(high, top); n++) {
        let here = storeys.find((s) => s.floor === floor && s.n === n);
        if (!here) storeys.push((here = { floor, n, y: 0, foot, top, who: householdOf(floor, n), seen: true }));
        here.y = foot + n * STOREY_HEIGHT;
        here.foot = foot;
        here.top = top;
        here.seen = true;
      }
    }
    retain(storeys, (s) => s.seen);

    watch.dt = dt;
    watch.time += dt;
    watch.calm = reduced ? 0.3 : 1;
    watch.jolt = this.jolt;
    this.jolt = 0;
    watch.youX = sim.larva.x;
    for (const { who, y } of this.storeys) {
      watch.youY = sim.larva.y - y;
      for (const one of who) one.update(watch);
    }
  }

  /** Whoever is lifting his hat to you, and where. */
  greeting(): Point | null {
    for (const { who, y } of this.storeys) {
      for (const one of who) {
        const at = one.greeting?.();
        if (at) return { x: at.x, y: at.y + y };
      }
    }
    return null;
  }

  draw(compositor: Compositor): void {
    const { shapes, watch } = this;
    this.storeys.forEach(({ floor, foot, top, who, y }, i) => {
      shapes.offsetY = y;
      watch.low = this.low - y;
      watch.high = this.high - y;
      for (const one of who) one.draw(shapes, watch);
      shapes.offsetY = 0;
      // A floor at a time, and never in front of its landing.
      if (this.storeys[i + 1]?.floor !== floor) compositor.alive(shapes, AIR, [-NEAR_WALL, NEAR_WALL, foot + LANDING.H, top]);
    });
  }
}
