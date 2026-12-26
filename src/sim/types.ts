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
  /** Gathering up line to let go of all at once; and then yours is limp. */
  | "slackWindup"
  | "slack"
  /** One, two, three. */
  | "waltz"
  /** Her legs in a ring round you, turning; and then shut. */
  | "embraceWindup"
  | "embrace"
  /** With the Bellhop in her. */
  | "swallow"
  /** The truce: she has the weight of the lift, or it has her. */
  | "braced"
  | "heaves"
  /** One foot has gone from under her, and that side of it is yours until she has found it. */
  | "leans"
  /** The loom: at her work; after one she has dropped; and quite still, because you caught them. */
  | "works"
  | "reaches"
  | "stills"
  /** The roof: hung in the day. */
  | "basks"
  /** Under you, on the end of her own line; and then with none. */
  | "dangles"
  | "falls"
  /** In the dark, over the cradles. */
  | "hums"
  | "stops"
  | "listens"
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

export type Attack = "spit" | "drop" | "yank" | "weave" | "slack" | "waltz" | "embrace";
/** `claws` met you on your way into her; `bite` is hers closing on you because you held on too long. `spines` are a lantern's. */
export type Hurt = "snap" | "drop" | "yank" | "reel" | "claws" | "bite" | "brood" | "thorn" | "spines" | "barrier" | "web" | "lift" | "shuttle"
  /** The guests of the hotel, and what is in their rooms. `shut`: too long with your head against something closed. `light`: outside. */
  | "bellhop" | "shears" | "lodger" | "maitre" | "slippers" | "woken" | "steam" | "chandelier" | "sign" | "light" | "shut";
export type Act = "sleep" | "fight" | "finale" | "won" | "lost";

/** rest: a landing between floors. climb: the way up to her. duel: her. cut: her line. fall: what comes of that. */
export type Phase = "rest" | "climb" | "duel" | "cut" | "fall";
/** How kind it is. `late` is as intended, but after hours: another way up altogether (climbs/afterHours.ts). */
export type Difficulty = "gentle" | "true" | "bare" | "late";
export interface RunStart {
  floor?: number;
  difficulty?: Difficulty;
  /** Ids of those already freed, whose cocoons are left open. */
  freed?: readonly number[];
  /** Begin with the duel: where you go on from if she beat you there. */
  duel?: boolean;
  /** Which of the floor's climbs to begin with, from 0. */
  ascent?: number;
  /** Strands somebody has tied on for you, until the next floor. */
  spare?: number;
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
  /** Units a second, if nothing is holding them up. */
  falls?: number;
}

/** What every guest and every piece of furniture has. */
interface Resident {
  id: number;
  x: number;
  y: number;
  /** The wall it belongs to, or the way it is facing. */
  side: -1 | 1;
  age: number;
  /** Seconds before it can be taken hold of again. */
  shy: number;
  gone: boolean;
}
/** A stretch of the shaft from one place to another. */
interface Span {
  x0: number;
  x1: number;
}

/** Gets on to your line and runs down it, but only while it is tight. `run` is 0 at the top of it and 1 at you. */
export interface Silverfish extends Resident { kind: "silverfish"; on: boolean; run: number; bites: number }
/** An earwig on a rail across the shaft, who runs to any tight thread over it and trims it. `blades` go from 0, open, to 1, shut; below zero they are resting. */
export interface Shears extends Resident { kind: "shears"; home: number; blades: number }
/** A bell with legs. A tight line near him rings, and he always comes. Three dings later he goes off. */
export interface Bellhop extends Resident { kind: "bellhop"; mood: "waits" | "comes" | "rings" | "thrown" | "left"; clock: number; speed: number }
/** Lives on whichever wall you are not on: when you let go, so do they. `jump` counts down as they cross. With a chandelier in the way they get no further than that: `light` is which, and `swings` how long they can hang on to it. A letter of the sign they take for a bed with a lamp, and `sits` is how long they give it. */
export interface Lodger extends Resident { kind: "lodger"; awake: boolean; jump: number; bite: number; light: number; swings: number; sits: number }
/** The Maitre d'. Strikes at whatever moves, and then has to fold everything away again. */
export interface Maitre extends Resident { kind: "maitre"; mood: "still" | "strikes" | "folds"; clock: number; watches: number; passed: boolean }
/** A guest on the way to his room, filling half the shaft. He can be hurried, and ridden. `push` is how far he still has to slide, and `fuss` how long everybody goes on looking at him afterwards. */
export interface Snail extends Resident { kind: "snail"; push: number; fuss: number }
/** One centipede, a long time going by. The span is where there is some of him. When he has `lost` a slipper he does not go by once: he goes back for it, and back again. */
export interface LongGuest extends Resident, Span { kind: "longGuest"; awake: boolean; lost: boolean; clock: number }
/** Brood who want your thread for their own, and pull. */
export interface Grabber extends Resident { kind: "grabber"; home: number; on: boolean; clock: number; frightened: boolean }
/** Somebody small, asleep, who a hard throw wakes. */
export interface Sleeper extends Resident { kind: "sleeper"; awake: boolean; clock: number }
/** One of those you let out. Up is where it is going, and it does not come back. */
export interface Riser extends Resident { kind: "riser"; outside: number }

/** Open as far as your line is full, from the side you are not on. `hang` is how long it waits before it falls shut. */
export interface Gate extends Resident, Span { kind: "gate"; open: number; hang: number; passed: boolean }
/** Soft, and shut, until a tight line across it has cut it. */
export interface Sheet extends Resident, Span { kind: "sheet"; cut: number }
/** The same on the loom, weaving itself across from one side. */
export interface Cloth extends Resident, Span { kind: "cloth"; started: boolean; woven: number; cut: number }
/** When it whistles, let go: it scalds both walls, and lifts whoever is in the air. */
export interface Kettle extends Resident { kind: "kettle"; mood: "cold" | "whistles" | "blows"; clock: number }
/** Across the whole shaft on one and two, and edge on for three; or for as long as there is somebody hanging from it, which is `hung`. */
export interface Chandelier extends Resident, Span { kind: "chandelier"; beat: 0 | 1 | 2; hung: number }
/** Side by side across the shaft. A soft throw rocks one aside; `at` is which, and `aside` how long for. */
export interface Cradles extends Resident, Span { kind: "cradles"; aside: number; at: number }
/** A letter of the hotel's sign, on the outside of the building. Hold it in the dark. */
export interface Letter extends Resident { kind: "letter"; light: "dark" | "buzzes" | "lit" }
/** Blows from its own side while you are in the air. */
export interface Draught extends Resident { kind: "draught" }
/** A stretch of wall that is not there. */
export interface Sky extends Resident { kind: "sky" }

export type Guest =
  | Silverfish | Shears | Bellhop | Lodger | Maitre | Snail | LongGuest | Grabber | Sleeper | Riser
  | Gate | Sheet | Cloth | Kettle | Chandelier | Cradles | Letter | Draught | Sky;
export type GuestKind = Guest["kind"];
export type GuestOf<K extends GuestKind> = Extract<Guest, { kind: K }>;
/**
 * What a guest does that anybody should see or hear. `stirs`: it has noticed you.
 * `warns`: a tell, or one more beat of one. `acts`: it does it. `foiled`: you got
 * the better of it, and it is out of the way. `bumped`: you ran into it.
 * `outdone`: it is still there, but you got by. `leaves`: it has had enough of waiting.
 */
export type Deed = "stirs" | "warns" | "acts" | "foiled" | "bumped" | "outdone" | "leaves";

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
  /** Throws she caught. */
  caught: number;
  hurtBy: Partial<Record<Hurt, number>>;
}
