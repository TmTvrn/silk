/**
 * How the picture answers what happens. Each event has its own few lines, and
 * they only ever play the instruments in `Cast`: nothing here is drawn, and
 * nothing here can change the game.
 */
import type { EventHandlers } from "../../../sim/events.ts";
import type { Sim } from "../../../sim/sim.ts";
import type { Camera } from "../../camera.ts";
import type { LarvaRig } from "../../larva/larvaRig.ts";
import type { Lighting } from "../../lighting.ts";
import type { Thread } from "../../line/thread.ts";
import type { WeaverRig } from "../../weaver/weaverRig.ts";
import type { FallingThorns } from "../fallingThorns.ts";
import type { FreedMoths } from "../freedMoths.ts";
import type { Impact } from "../impact.ts";
import type { Particles } from "../particles.ts";
import type { Streaks } from "../streaks.ts";
import type { Trail } from "../trail.ts";
import { LARVA_REACTIONS } from "./larva.ts";
import { LAST_REACTIONS } from "./last.ts";
import { SHAFT_REACTIONS } from "./shaft.ts";
import { WEAVER_REACTIONS } from "./weaver.ts";

/** Everything a reaction may set going. */
export interface Cast {
  readonly camera: Camera;
  readonly lighting: Lighting;
  readonly weaver: WeaverRig;
  readonly larva: LarvaRig;
  readonly thread: Thread;
  readonly particles: Particles;
  readonly trail: Trail;
  readonly impact: Impact;
  readonly streaks: Streaks;
  readonly fallingThorns: FallingThorns;
  readonly freedMoths: FreedMoths;
}

export type Reactions = EventHandlers<[cast: Cast, sim: Sim]>;

export const REACTIONS: Reactions = { ...LARVA_REACTIONS, ...WEAVER_REACTIONS, ...SHAFT_REACTIONS, ...LAST_REACTIONS };
