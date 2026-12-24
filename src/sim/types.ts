/** Everything there is in the shaft, as plain data. */
export type Dir = -1 | 0 | 1;

export type LarvaState =
  | "air"
  | "cling"
  | "fling"
  /** The same, on a climb: she is out of reach, so letting go carries you up the shaft. */
  | "soar"
  /** Teeth in her, for as long as you hold on. */
  | "bite"
  /** Crossing the shaft on a thread of your own. */
  | "zip"
  | "tumble"
  /** Being hauled to her mouth by a yank. */
  | "hauled"
  | "dead"
  /** Finale: the wall holds you while she hangs below. */
  | "anchor"
  | "free";

export type WeaverMode =
  | "rescue"
  | "sleep"
  | "wake"
  | "prowl"
  | "spitWindup"
  | "spit"
  | "dropWindup"
  | "drop"
  | "dropped"
  | "climbBack"
  | "yankWindup"
  | "yank"
  /** Stringing barbed thread across the shaft: both hind legs busy, wide open. */
  | "weaveWindup"
  | "weave"
  /** Winding in a larva she has gummed. */
  | "reel"
  | "stagger"
  /** You have your teeth in her. */
  | "bitten"
  /** Hauling you both up to the next landing. */
  | "shift"
  /** Waiting above a landing, looking down at you. */
  | "perch"
  /** Out of sight above, climbing. */
  | "away"
  /** Coming back down to deal with you. */
  | "enter"
  /** Finale. */
  | "slip"
  | "hang"
  | "fall"
  /** You never let go. */
  | "kept";

export type Attack = "spit" | "drop" | "yank" | "weave";
/** `claws` met you on your way into her; `bite` is hers closing on you because you held on too long. `spines` are a lantern's. */
export type Hurt = "snap" | "drop" | "yank" | "reel" | "claws" | "bite" | "brood" | "thorn" | "spines" | "barrier" | "web" | "lift" | "shuttle";
export type Act = "sleep" | "fight" | "finale" | "won" | "lost";

/** rest: a landing between floors. climb: the way up to her. duel: her. */
export type Phase = "rest" | "climb" | "duel";
export type Difficulty = "gentle" | "true" | "bare";
export interface RunStart {
  floor?: number;
  difficulty?: Difficulty;
  /** Ids of those already freed, whose cocoons are left open. */
  freed?: readonly number[];
  /** Begin with the duel: where you go on from if she beat you there. */
  duel?: boolean;
  /** Begin on the first landing with her already awake: you have been here before. */
  awake?: boolean;
}

export interface Larva {
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: LarvaState;
  side: Dir;
  hp: number;
  /** Strands when whole. */
  maxHp: number;
  /** Skins shed: 0 to 3. 1 can bite, 2 can throw a thread, 3 holds longer past full. */
  instar: number;
  /** Seconds left of shedding a skin. */
  moult: number;
  tension: number;
  /** Seconds spent past full stretch. */
  strainTime: number;
  slack: number;
  /** Line length fixed when the wall was grabbed. */
  gripLength: number;
  /** Stretch pulled out after you had gone as far down as you go. */
  sunk: number;
  /** Tension she is forcing into the line (a landing jolt or her own pull). */
  forced: number;
  invulnerable: number;
  stateTime: number;
  power: number;
  /** Wriggles left before the slime gives; 0 when clean. */
  slime: number;
  slimeTime: number;
  /** Extra power from holding past full tension or tearing free of slime. */
  overfill: number;
  /** Id of the lantern being held, 0 for a wall. */
  lanternId: number;
  /** Turns of your own line wound round you: up as you roll yourself up it, down as it lets you down again. */
  wound: number;
}

export interface Weaver {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tilt: number;
  mode: WeaverMode;
  modeTime: number;
  modeLength: number;
  legHp: number[];
  /** Where she is in her climbing rhythm; she hauls twice in each whole turn. */
  stride: number;
  /** Where the current attack is pointed. */
  aimX: number;
  aimY: number;
  aimLocked: boolean;
  fromY: number;
  flinch: number;
}

export interface Bolt {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

export interface Brood {
  id: number;
  x: number;
  y: number;
  age: number;
  sway: number;
}

/** A patch of slime left where a shot met the wall. */
export interface SlimePatch {
  id: number;
  x: number;
  y: number;
  side: Dir;
  age: number;
}

export interface Thorn {
  id: number;
  side: Dir;
  y: number;
  age: number;
}

export interface Lantern {
  id: number;
  x: number;
  y: number;
  vy: number;
  hover: number;
  /** The side its armour is on, 0 for none. */
  armour: Dir;
  age: number;
  sway: number;
  /** Time before it can be held again. */
  shyTime: number;
  /** Still fixed to the shaft above, waiting to be met. */
  roosting: boolean;
}

/**
 * Something spiked across the shaft with a gap in it. A `beam` is fixed. A `slide`
 * runs from wall to wall and back. A `web` is barbed thread she has strung in a duel:
 * a hard enough fling tears it, and spends itself doing so.
 */
export interface Barrier {
  id: number;
  kind: "beam" | "slide" | "web";
  /** Age, which is also where a slide is in its run. */
  age: number;
  x0: number;
  x1: number;
  y: number;
}

/** What comes up the shaft after you on some climbs: a car with wreckage on its roof. */
export interface Lift {
  /** Its roof. */
  y: number;
  /** Its own speed up the shaft. */
  speed: number;
  /** Seconds before it goes on, after it has hit you. */
  stallTime: number;
  age: number;
}

/**
 * Shot across the shaft on a wire at the height you hang at. It keeps to that
 * height, and there is no gap in it: be over it, or be under it.
 */
export interface Shuttle {
  id: number;
  y: number;
  /** Its middle, once it is off, and which way it goes. */
  x: number;
  dir: -1 | 1;
  /** Seconds until it is let go; the wire shows from the start. Below zero it is on its way. */
  wait: number;
}

/** Someone she has wrapped up. `id` is the same in every climb. */
export interface Cocoon {
  id: number;
  x: number;
  y: number;
  /** Freed on an earlier climb. */
  open: boolean;
}

export interface Stats {
  time: number;
  flings: number;
  hits: number;
  counters: number;
  hurts: number;
  cuts: number;
  slips: number;
  slimed: number;
  bursts: number;
  chews: number;
  zips: number;
  hurtBy: Partial<Record<Hurt, number>>;
}
