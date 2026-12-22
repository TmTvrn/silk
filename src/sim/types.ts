export type Dir = -1 | 0 | 1;

export type LarvaState =
  | "air"
  | "cling"
  | "fling"
  | "tumble"
  /** Being hauled to her mouth by a yank. */
  | "hauled"
  | "dead"
  /** Finale: the wall holds you while she hangs below. */
  | "anchor"
  | "free";

export type WeaverMode =
  | "sleep"
  | "wake"
  | "prowl"
  | "spitWind"
  | "spit"
  | "dropWind"
  | "drop"
  | "dropped"
  | "climbBack"
  | "yankWind"
  | "yank"
  | "stagger"
  | "shift"
  /** Finale. */
  | "slip"
  | "hang"
  | "fall";

export type Attack = "spit" | "drop" | "yank";
export type Hurt = Attack | "claws" | "brood";
export type Scene = "sleep" | "fight" | "finale" | "won" | "lost";

export interface Larva {
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: LarvaState;
  side: Dir;
  hp: number;
  tension: number;
  /** Seconds spent past full stretch. */
  over: number;
  pay: number;
  /** Line length fixed when the wall was grabbed. */
  grip: number;
  /** Wall that has run past while held at the bottom edge. */
  deep: number;
  /** Tension she is forcing into the line (a landing jolt or her own pull). */
  forced: number;
  inv: number;
  t: number;
  power: number;
}

export interface Weaver {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tilt: number;
  mode: WeaverMode;
  t: number;
  dur: number;
  legs: number[];
  act: number;
  /** Where the current attack is pointed. */
  aimX: number;
  aimY: number;
  locked: boolean;
  fromY: number;
  flinch: number;
}

export interface Bolt {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
}

export interface Brood {
  id: number;
  x: number;
  y: number;
  gold: boolean;
  t: number;
  sway: number;
}

export type SimEvent =
  | { k: "wake" }
  | { k: "cling"; x: number; y: number; side: Dir }
  | { k: "taut" }
  | { k: "full" }
  | { k: "slip"; x: number; y: number }
  | { k: "leap"; x: number; y: number; side: Dir }
  | { k: "fling"; x: number; y: number; power: number; side: Dir }
  | { k: "hit"; x: number; y: number; dx: number; dy: number; power: number; damage: number; counter: boolean; open: boolean }
  | { k: "leg"; index: number; left: number }
  | { k: "crack"; index: number; hp: number }
  | { k: "wind"; attack: Attack }
  | { k: "spit"; x: number; y: number }
  | { k: "splat"; x: number; y: number }
  | { k: "drop" }
  | { k: "land"; x: number; y: number }
  | { k: "yank"; held: boolean }
  | { k: "bite" }
  | { k: "hurt"; by: Hurt; hp: number; x: number; y: number }
  | { k: "cut"; x: number; y: number; gold: boolean; byLine: boolean }
  | { k: "mend"; hp: number }
  | { k: "act"; act: number }
  | { k: "slipping" }
  | { k: "hanging" }
  | { k: "letgo" }
  | { k: "won" }
  | { k: "dead"; by: Hurt };

export interface Stats {
  time: number;
  flings: number;
  hits: number;
  counters: number;
  hurts: number;
  cuts: number;
  slips: number;
  hurtBy: Partial<Record<Hurt, number>>;
}
