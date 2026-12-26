/**
 * Everything the simulation says out loud. Drawing, sound, hints and the story
 * never look for changes themselves: they listen for these.
 */
import type { Attack, Deed, Dir, GuestKind, Hurt } from "./types.ts";

export type SimEvent =
  | { type: "wake" }
  /** Arrived at a landing. */
  | { type: "floor"; floor: number }
  /** Arrived at the landing half way up a floor. */
  | { type: "ledge"; floor: number; ascent: number }
  | { type: "climb"; floor: number; ascent: number }
  /** She has turned round. */
  | { type: "duel"; floor: number }
  | { type: "moult"; instar: number }
  | { type: "freed"; id: number; x: number; y: number }
  /** One heave of her climb: which set of legs took the weight. */
  | { type: "haul"; set: 0 | 1 }
  /** She has had enough of carrying you, and has stopped until you pull. */
  | { type: "deadweight" }
  | { type: "soar"; x: number; y: number; power: number; side: Dir }
  | { type: "sink"; x: number; y: number }
  | { type: "chew"; x: number; y: number; n: number }
  | { type: "zip"; x: number; y: number; side: Dir }
  /** Something has started up the shaft below you, or has given up. */
  | { type: "lift"; on: boolean }
  /** It has gone through a beam. */
  | { type: "crush"; x: number; y: number }
  | { type: "cling"; x: number; y: number; side: Dir }
  | { type: "latch"; x: number; y: number; side: Dir }
  /** Another half turn of the line round you, winding up it. */
  | { type: "wind"; x: number; y: number }
  /** Its wire has come tight across the shaft; and then it is let go. */
  | { type: "shuttle"; y: number; dir: -1 | 1; off: boolean }
  | { type: "taut" }
  | { type: "full" }
  /** Past full: it will do the most it can, and it will not last. */
  | { type: "over" }
  | { type: "slip"; x: number; y: number }
  | { type: "leap"; x: number; y: number; side: Dir }
  | { type: "fling"; x: number; y: number; power: number; side: Dir }
  | { type: "hit"; x: number; y: number; dx: number; dy: number; power: number; damage: number; counter: boolean; open: boolean }
  /** The leg that follows you has got to the wall you are on. */
  | { type: "guard"; side: Dir }
  /** And that is where you threw yourself from: she flicks you across the shaft. */
  | { type: "caught"; x: number; y: number; side: Dir }
  /** `by` is which of the other guests did it to them, if it was not you. */
  | { type: "guest"; id: number; kind: GuestKind; deed: Deed; x: number; y: number; by?: GuestKind }
  | { type: "leg"; index: number; left: number }
  /** Your line has gone limp; and then she cracks it like a whip, or finds you at the other end of it. */
  | { type: "slack" }
  | { type: "whip"; taken: boolean }
  /** One, two or three, counted from 0. */
  | { type: "beat"; n: 0 | 1 | 2 }
  /** The ring shuts. */
  | { type: "embrace" }
  /** The Bellhop goes down, and then goes off. */
  | { type: "swallow"; x: number; y: number }
  | { type: "boom"; x: number; y: number }
  /** You are above her, with her line between your hands; it sings, or a strand of it goes, or she puts one back; and then you both fall. */
  | { type: "above" }
  | { type: "twang"; x: number; y: number }
  | { type: "saw"; x: number; y: number; left: number }
  | { type: "mended"; left: number }
  | { type: "falling" }
  | { type: "landed" }
  /** You threw yourself at her out of the daylight, sooner than wait for the shade. */
  | { type: "dared" }
  /** The lift comes down a notch. */
  | { type: "notch"; left: number }
  /** Her foot has gone on one side of it; and then the two of you have it level again, and if you were quick about it, a tooth higher than it was. */
  | { type: "tips"; side: Dir }
  | { type: "righted"; higher: boolean }
  /** The loom keeps time, and sends its shuttle across at this height. */
  | { type: "loom"; y: number; long: boolean }
  /** One of the others comes off it; and you catch them, or nobody does. */
  | { type: "dropsOne"; x: number }
  | { type: "caughtOne" }
  | { type: "lostOne"; x: number }
  /** The lullaby, for so long; the breath in which it breaks off; and then she is listening, and hears you. */
  | { type: "hums"; time: number }
  | { type: "stops" }
  | { type: "listens" }
  | { type: "heard"; x: number; y: number }
  /** The top of a floor on which she has not been met. */
  | { type: "through"; floor: number }
  | { type: "crack"; index: number; hp: number }
  /** The leg is half gone, and she changes her mind about you. */
  | { type: "half"; index: number }
  | { type: "weave"; y: number; gap: number }
  /** You went through her web instead of round it. */
  | { type: "tear"; x: number; y: number }
  | { type: "windup"; attack: Attack }
  | { type: "spit"; x: number; y: number }
  | { type: "splat"; x: number; y: number }
  | { type: "slimed"; x: number; y: number; wall: boolean }
  | { type: "wriggle"; x: number; y: number; left: number }
  /** Out of the slime: by wriggling, or because something sharp took it off you. */
  | { type: "tore"; x: number; y: number; by: "wriggle" | "spikes" }
  | { type: "reel" }
  | { type: "drop" }
  | { type: "land"; x: number; y: number }
  | { type: "yank"; held: boolean }
  | { type: "bite" }
  /** Hers are open, and will close on you in `time` seconds if you still have your teeth in. */
  | { type: "claws"; time: number }
  | { type: "hurt"; by: Hurt; hp: number; x: number; y: number }
  | { type: "cut"; x: number; y: number; byLine: boolean }
  /** A thorn loses the wall. */
  | { type: "shed"; x: number; y: number; side: Dir }
  | { type: "burst"; x: number; y: number; fed: boolean }
  | { type: "mend"; hp: number }
  | { type: "slipping" }
  | { type: "hanging" }
  | { type: "letgo" }
  | { type: "kept" }
  | { type: "won"; kept: boolean }
  | { type: "dead"; by: Hurt };

export type EventType = SimEvent["type"];
export type EventOf<T extends EventType> = Extract<SimEvent, { type: T }>;

/** What to do about each kind of event, for those that matter to whoever is listening. */
export type EventHandlers<Args extends unknown[] = []> = {
  readonly [T in EventType]?: (event: EventOf<T>, ...args: Args) => void;
};

export function dispatch<Args extends unknown[]>(handlers: EventHandlers<Args>, event: SimEvent, ...args: Args): void {
  // The table pairs every type with its own handler, which the compiler cannot follow through a lookup.
  (handlers[event.type] as ((event: SimEvent, ...args: Args) => void) | undefined)?.(event, ...args);
}
