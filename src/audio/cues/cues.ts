/** What each thing that happens sounds like. */
import type { EventHandlers } from "../../sim/events.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Music } from "../music/music.ts";
import type { Sounds } from "../sounds/sounds.ts";
import type { VoiceSynth } from "../voiceSynth.ts";
import { GUEST_CUES } from "./guests.ts";
import { LARVA_CUES } from "./larva.ts";
import { LAST_CUES } from "./last.ts";
import { SHAFT_CUES } from "./shaft.ts";
import { WEAVER_CUES } from "./weaver.ts";

/** What a cue has to play with. */
export interface Band {
  readonly s: Sounds;
  readonly music: Music;
  readonly voice: VoiceSynth;
  /** How far her voice has come apart, 0 to 1. */
  broken: number;
  /** How many of the others have been let out, for the note the next goes up by. */
  freed: number;
  /** The turns round you at the last tick, to know which way you are going. */
  wound: number;
  /** When that tick was, so that a fast spin does not pile them up. */
  ticked: number;
  /** When the line last caught, so that the band can make room for it. */
  caught: number;
  /** Which step that was. */
  step: number;
  readonly ctx: BaseAudioContext;
}

export type Cues = EventHandlers<[band: Band, sim: Sim]>;

export const CUES: Cues = { ...LARVA_CUES, ...WEAVER_CUES, ...SHAFT_CUES, ...GUEST_CUES, ...LAST_CUES };
