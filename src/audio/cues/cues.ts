/** What each thing that happens sounds like. */
import type { EventHandlers } from "../../sim/events.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Music } from "../music/music.ts";
import type { Sounds } from "../sounds/sounds.ts";
import { LARVA_CUES } from "./larva.ts";
import { SHAFT_CUES } from "./shaft.ts";
import { WEAVER_CUES } from "./weaver.ts";

/** What a cue has to play with. */
export interface Band {
  readonly s: Sounds;
  readonly music: Music;
  /** How far her voice has come apart, 0 to 1. */
  broken: number;
  /** How many of the others have been let out, for the note the next goes up by. */
  freed: number;
}

export type Cues = EventHandlers<[band: Band, sim: Sim]>;

export const CUES: Cues = { ...LARVA_CUES, ...WEAVER_CUES, ...SHAFT_CUES };
