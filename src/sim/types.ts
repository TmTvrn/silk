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
  /** Stringing barbed thread across the shaft: both hind legs busy, wide open. */
  | "weaveWind"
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
export type Hurt = "drop" | "yank" | "reel" | "claws" | "brood" | "thorn" | "spar" | "lift";
export type Scene = "sleep" | "fight" | "finale" | "won" | "lost";

/** rest: a landing between floors. climb: the way up to her. duel: her. */
export type Phase = "rest" | "climb" | "duel";
export type Ease = "gentle" | "true" | "bare";
export interface Start {
  floor?: number;
  ease?: Ease;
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
  max: number;
  /** Skins shed: 0 to 3. 1 can bite, 2 can throw a thread, 3 can hold past full. */
  instar: number;
  /** Seconds left of shedding a skin. */
  moult: number;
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
  /** Wriggles left before the slime gives; 0 when clean. */
  gum: number;
  gumT: number;
  /** Stretch beyond full, only possible while glued. */
  extra: number;
  /** Id of the lantern being held, 0 for a wall. */
  on: number;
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
  /** Where she is in her climbing rhythm; she hauls twice in each whole turn. */
  stride: number;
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
  t: number;
  sway: number;
}

/** A patch of slime left where a shot met the wall. */
export interface Patch {
  id: number;
  x: number;
  y: number;
  side: Dir;
  t: number;
}

export interface Thorn {
  id: number;
  side: Dir;
  y: number;
  t: number;
}

export interface Lantern {
  id: number;
  x: number;
  y: number;
  vy: number;
  hover: number;
  /** The side its armour is on, 0 for none. */
  spike: Dir;
  t: number;
  sway: number;
  /** Time before it can be held again. */
  shy: number;
  /** Still fixed to the shaft above, waiting to be met. */
  roost: boolean;
}

/**
 * Something spiked across the shaft with a gap in it. A `beam` is fixed. A `slide`
 * runs from wall to wall and back. A `web` is barbed thread she has strung in a duel:
 * a hard enough fling tears it, and spends itself doing so.
 */
export interface Spar {
  id: number;
  kind: "beam" | "slide" | "web";
  /** Age, which is also where a slide is in its run. */
  t: number;
  x0: number;
  x1: number;
  y: number;
}

/** What comes up the shaft after you on some climbs: a car with wreckage on its roof. */
export interface Lift {
  /** Its roof. */
  y: number;
  /** Its own speed up the shaft. */
  v: number;
  /** Seconds before it goes on, after it has hit you. */
  stall: number;
  t: number;
}

/** Someone she has wrapped up. `id` is the same in every climb. */
export interface Cocoon {
  id: number;
  x: number;
  y: number;
  /** Freed on an earlier climb. */
  open: boolean;
}

export type SimEvent =
  | { k: "wake" }
  /** Arrived at a landing. */
  | { k: "floor"; floor: number }
  | { k: "climb"; floor: number }
  /** She has turned round. */
  | { k: "duel"; floor: number }
  | { k: "moult"; instar: number }
  | { k: "freed"; id: number; x: number; y: number }
  /** One heave of her climb: which set of legs took the weight. */
  | { k: "haul"; set: 0 | 1 }
  | { k: "soar"; x: number; y: number; power: number; side: Dir }
  | { k: "sink"; x: number; y: number }
  | { k: "chew"; x: number; y: number; n: number }
  | { k: "zip"; x: number; y: number; side: Dir }
  /** Something has started up the shaft below you, or has given up. */
  | { k: "lift"; on: boolean }
  /** It has gone through a beam. */
  | { k: "crush"; x: number; y: number }
  | { k: "cling"; x: number; y: number; side: Dir }
  | { k: "latch"; x: number; y: number; side: Dir }
  | { k: "taut" }
  | { k: "full" }
  | { k: "slip"; x: number; y: number }
  | { k: "leap"; x: number; y: number; side: Dir }
  | { k: "fling"; x: number; y: number; power: number; side: Dir }
  | { k: "hit"; x: number; y: number; dx: number; dy: number; power: number; damage: number; counter: boolean; open: boolean }
  | { k: "leg"; index: number; left: number }
  | { k: "crack"; index: number; hp: number }
  /** The leg is half gone, and she changes her mind about you. */
  | { k: "half"; index: number }
  | { k: "weave"; y: number; gap: number }
  /** You went through her web instead of round it. */
  | { k: "tear"; x: number; y: number }
  | { k: "wind"; attack: Attack }
  | { k: "spit"; x: number; y: number }
  | { k: "splat"; x: number; y: number }
  | { k: "gummed"; x: number; y: number; wall: boolean }
  | { k: "wriggle"; x: number; y: number; left: number }
  /** Out of the slime: by wriggling, or because something sharp took it off you. */
  | { k: "tore"; x: number; y: number; by: "wriggle" | "spikes" }
  | { k: "reel" }
  | { k: "drop" }
  | { k: "land"; x: number; y: number }
  | { k: "yank"; held: boolean }
  | { k: "bite" }
  | { k: "hurt"; by: Hurt; hp: number; x: number; y: number }
  | { k: "cut"; x: number; y: number; byLine: boolean }
  /** A thorn loses the wall. */
  | { k: "shed"; x: number; y: number; side: Dir }
  | { k: "burst"; x: number; y: number; fed: boolean }
  | { k: "mend"; hp: number }
  | { k: "slipping" }
  | { k: "hanging" }
  | { k: "letgo" }
  | { k: "kept" }
  | { k: "won"; kept: boolean }
  | { k: "dead"; by: Hurt };

export interface Stats {
  time: number;
  flings: number;
  hits: number;
  counters: number;
  hurts: number;
  cuts: number;
  slips: number;
  gums: number;
  bursts: number;
  chews: number;
  zips: number;
  hurtBy: Partial<Record<Hurt, number>>;
}
