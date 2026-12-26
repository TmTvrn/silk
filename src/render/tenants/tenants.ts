/**
 * The people of the Hotel Mori: everyone who lives in the back wall of the
 * shaft, on whichever floors are in sight. They are lit and dimmed with the
 * wall, and stand between it and everything that matters. Nothing they do can
 * reach you, and nothing you do is any help to them.
 */
import { retain } from "../../shared/lists.ts";
import type { EventHandlers, SimEvent } from "../../sim/events.ts";
import { dispatch } from "../../sim/events.ts";
import { isDark, isListening } from "../../sim/hush.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Compositor } from "../engine/compositor.ts";
import type { GL } from "../engine/gl.ts";
import { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Stretch } from "../hotel/hotel.ts";
import { LANDING } from "../hotel/shaft/landing.ts";
import type { Photograph } from "../stage/stage.ts";
import type { Crew } from "./puppet/crew.ts";
import { householdOf } from "./household.ts";
import type { Tenant } from "./tenant.ts";
import { NEAR_WALL, STOREY_HEIGHT } from "./tenant.ts";
import { Watch } from "./watch.ts";

/** How much of it there is between them and you: as much as in front of the wall itself. */
const AIR = 0.36;
/** What can be felt through the walls, 0 to 1. */
const JOLTS: EventHandlers<[feel: (k: number) => void]> = {
  land: (_e, feel) => feel(1),
  landed: (_e, feel) => feel(1),
  notch: (_e, feel) => feel(0.6),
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
  low: number;
  top: number;
  who: readonly Tenant[];
  seen: boolean;
  /** Whether they are modelled. It is settled before they come in sight, and does not change while they are. */
  modelled: boolean;
}

export class Tenants {
  private readonly watch = new Watch();
  private readonly shapes: ShapeBatch;
  private readonly storeys: Storey[] = [];
  private jolt = 0;
  /** Whoever stands in for them, once they have come. */
  private standIns: Crew | null = null;

  private low = 0;
  private high = 0;

  /** `shapes` is whatever the rest of the scene is drawn with. */
  constructor(gl: GL, shapes: ShapeBatch) {
    this.shapes = new ShapeBatch(gl, 2000, shapes);
  }

  /** Taken away, everybody is drawn again at once. */
  set crew(crew: Crew | null) {
    this.standIns = crew;
    if (!crew) for (const s of this.storeys) s.modelled = false;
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
    for (const { floor, foot, low: sill, top } of stretches) {
      for (let n = Math.max(1, Math.floor((Math.max(low, sill) - foot) / STOREY_HEIGHT)); foot + n * STOREY_HEIGHT < Math.min(high, top); n++) {
        let here = storeys.find((s) => s.floor === floor && s.n === n);
        if (!here) storeys.push((here = { floor, n, y: 0, low: sill, top, who: householdOf(floor, n), seen: true, modelled: this.standIns !== null }));
        here.y = foot + n * STOREY_HEIGHT;
        here.low = sill;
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
    watch.dark = isDark(sim);
    watch.hark = watch.dark && isListening(sim);
    watch.youX = sim.larva.x;
    for (const { who, y } of this.storeys) {
      watch.youY = sim.larva.y - y;
      for (const one of who) one.update(watch);
    }
  }

  /** Puts everybody who is modelled in their places. */
  stand(crew: Crew): void {
    const { watch } = this;
    for (const { modelled, who, y } of this.storeys) {
      if (!modelled) continue;
      crew.up = y;
      this.look(y);
      for (const one of who) one.pose?.(crew, watch);
    }
  }
  /** The window, as it is measured from a ledge at `y`. */
  private look(y: number): void {
    this.watch.low = this.low - y;
    this.watch.high = this.high - y;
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

  /** `modelled` is the picture of those who are, and stand among the rest. */
  draw(compositor: Compositor, modelled: Photograph | null): void {
    const { shapes, watch } = this;
    let first = 0;
    this.storeys.forEach(({ floor, low, modelled: models, top, who, y }, i) => {
      shapes.offsetY = y;
      this.look(y);
      for (const one of who) {
        if (models && one.pose) one.drawUnder?.(shapes, watch);
        else one.draw(shapes, watch);
      }
      shapes.offsetY = 0;
      // A floor at a time, and never in front of its landing.
      if (this.storeys[i + 1]?.floor !== floor) {
        const clip = [-NEAR_WALL, NEAR_WALL, low + LANDING.H, top] as const;
        compositor.alive(shapes, AIR, clip);
        if (modelled) compositor.figure(modelled, { air: AIR, clip });
        if (this.drawOver(first, i)) compositor.alive(shapes, AIR, clip);
        first = i + 1;
      }
    });
  }

  /** What is in front of the models on some of the storeys, if there is any of it. */
  private drawOver(first: number, last: number): boolean {
    const { shapes, watch } = this;
    let any = false;
    for (const { modelled, who, y } of this.storeys.slice(first, last + 1)) {
      if (!modelled) continue;
      this.look(y);
      shapes.offsetY = y;
      for (const one of who) {
        if (!one.drawOver) continue;
        one.drawOver(shapes, watch);
        any = true;
      }
    }
    shapes.offsetY = 0;
    return any;
  }
}
