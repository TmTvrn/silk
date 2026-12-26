/**
 * Every number that shapes how the fight feels, in one place.
 * Units are world units and seconds. The shaft is 20 wide; y is up.
 */

export const DT = 1 / 120;

export const ARENA = {
  /** Half-width of the shaft. */
  HALF_WIDTH: 10,
  TOP: 15,
  /** Bottom of the normal play area. A wall crawl can take you below it. */
  FLOOR: -13.2,
  /** Keep hazards around for deep pulls and the flight back up. */
  CULL_Y: -60
} as const;

export const LARVA = {
  RADIUS: 0.42,
  GRAVITY: -40,
  STEER: 118,
  MAX_VX: 21,
  AIR_DRAG: 2.6,
  /** Pulling for a wall swings you out flat instead of dropping you. */
  STEER_GRAVITY: 0.24,
  /** Extra damping with no input, so letting go of the keys settles you. */
  IDLE_DRAG: 1.5,
  /** Downward speed relative to the wall, at the least. */
  CRAWL: 0.8,
  LEAP_VX: 24,
  LEAP_VY: 9,
  /** Pressing away this soon after releasing is a leap, not a fling. Every fling waits this long to be sure, and is felt to. */
  LEAP_GRACE: 0.045,
  /** With her about to drop, a fling is never what was meant: it can still be turned into a leap this long after releasing. */
  SECOND_THOUGHT: 0.1,
  INVULN: 1.3
} as const;

export const LINE = {
  /** Length she keeps you dangling at. */
  HANG: 7.4,
  /** Slack she pays out while you pull for a wall: enough for the far one, wherever she stands. */
  PAYOUT: 7.6,
  /** On the way there you dip this far below where you hang, and what is more than that is taken in again. */
  DIP: 1.3,
  TAKE_IN: 9,
  /** The bottom of every grip: from here the silk stretches and you stay. */
  DEEPEST: -11.8,
  PAYOUT_RATE: 26,
  REEL_RATE: 15,
  STIFFNESS: 46,
  DAMPING: 5.5,
  /** Grabbing a wall fixes the line's length; this much more stretch fills it. */
  STRETCH: 4.2,
  /** The same with her far above: a long line has more give in it. */
  LONG_STRETCH: 5.2,
  /** How fast you go down on a wall as it fills, whatever she is doing, and how much of that a full line takes away. */
  PULL: 6.3,
  RESIST: 0.8,
  TAUT: 0.45,
  FULL: 0.86,
  /** How long you can hold a full line before the silk snaps. A little past half of that it is past full. */
  GRIP_TIME: 1.7,
  EXTRA_POWER: 0.34,
  CLEAR_TIME: 2.3,
  SLIP_STUN: 0.55,
  /** Radius around a taut line that cuts brood. */
  CUT_RADIUS: 0.62
} as const;

/** Rolling yourself up the line, and being let down it again. */
export const WIND = {
  /** Up the line in the air, up a wall, and with a lantern under your arm. */
  SPEED: 9,
  WALL_SPEED: 7.5,
  LANTERN_SPEED: 5.5,
  /** How quickly it takes hold: up to speed in about four frames. */
  GRASP: 24,
  /** The shortest it gets. */
  SHORT: 2.6,
  LET_DOWN: 5,
  /** Line in one turn round you, and how fast it spins off you when you are thrown. */
  TURN: 2.6,
  UNWIND: 20,
  /** Tension spent in a second of it, on top of what the shorter line gives back. */
  SPEND: 1.2,
  /** What is left of your steering, rolled up. */
  SWAY: 0.45,
  /** How much further you hang than the line is long, for what you weigh. */
  SAG: 0.87,
  /** Seconds you can stay rolled up on a climb before you have to be let down, and how quickly you get your breath back. */
  BREATH: 1.5,
  REST: 1.2
} as const;

export const RESCUE = { FALL: 0.55, TIED: 1, TOTAL: 1.75 } as const;

export const FLING = {
  SPEED: 26,
  SPEED_PER_TENSION: 62,
  STEER: 16,
  MAX_TIME: 0.9,
  /** The least there ever is in a throw, however soon you let go. */
  MIN_POWER: 0.16,
  /** What a loose throw loses of its speed in a second. From across the shaft it only just gets to her. */
  LOOSE_DRAG: 22,
  /** A loose throw finds a lantern this far off, and this near to the way it was going (cosine). */
  LANTERN_REACH: 12,
  LANTERN_CONE: 0.86
} as const;

export const WEAVER = {
  HOME_Y: 5.9,
  /** Mouth (where the line is held) relative to the thorax, head-down. */
  MOUTH: 2.75,
  HIT_RADIUS: 2.7,
  LEGS: 8,
  X_LIMIT: 5.2,
  /** Where she waits above a landing, and how far above you she climbs. */
  PERCH_Y: 12.4,
  AWAY_Y: 30,
  /** Places she likes to fight from. */
  POSTS: [-3.4, -1.2, 1.2, 3.4],
  /** How far each heave lifts her body against her planted feet. */
  HEAVE: 0.3
} as const;

export const SPIT = { SPEED: 30, RADIUS: 0.55, LOCK_TIME: 0.2, LIFETIME: 2.2 } as const;
export const DROP = {
  LOCK_TIME: 0.36,
  /** How fast her aim follows you: slower than you can leap, so moving always beats waiting. */
  CHASE_SPEED: 11,
  SPEED: 76,
  BOTTOM: -8.2,
  HALF_WIDTH: 3.8,
  TRACK_SPEED: 13,
  /** Her claws go before her: how far below and above the thorax they catch you. */
  REACH: 6.2,
  OVER: 1.6,
  X_LIMIT: 6.6,
  RETURN_TIME: 0.95,
  /** The jolt of her landing leaves a held line at least this tight. */
  JOLT: 0.62
} as const;
export const YANK = { HAUL_SPEED: 52, BITE_RADIUS: 1.6, STAGGER_TIME: 1.7 } as const;
/** The leg that follows you. */
export const GUARD = {
  /** Seconds it takes from one wall to the other, floor by floor. */
  ACROSS: [1.8, 1.7, 1.6, 1.55, 1.45],
  /** How near a wall it must be to cover it, 0 to 1. */
  COVERS: 0.6,
  /** From this floor on, being caught costs a strand: all but the first time. */
  COSTS_FROM: 2
} as const;
/** She pays out line until yours goes limp. Seconds it lasts, seconds of rolling yourself up that take it all in, and how far it lets you drop. */
export const SLACK = { WINDUP: 0.95, TIME: 1.9, TAKE_UP: 0.7, DROPS: 5 } as const;
/** Seconds to a beat, three beats to a bar, and how early and how late still counts as on three. A tug leaves a held line at least this tight. Until the upbeat is over she has only the one leg up. */
export const WALTZ = { BEAT: 0.6, BARS: 2, EARLY: 0.12, LATE: 0.1, TUG: 0.62, UPBEAT: 0.35 } as const;
/** Seconds of the ring turning, of it standing still before it closes, and of it closing; how much of a turn it makes; and where the gaps leave room. */
export const EMBRACE = { WINDUP: 2.1, STILL: 0.7, CLOSE: 0.22, TURNS: 4.2, AT_WALL: 2, IN_MIDDLE: 4.2, TANGLED: 1.7 } as const;
/** What she ate: seconds until she wishes she had not, and what it does. */
export const SWALLOW = { TIME: 1.15, REACH: 3.6, DAMAGE: 4 } as const;
/** How long a counter leaves her reeling. */
export const STAGGER_TIME = 1.5;
export const BROOD = { RADIUS: 0.62, FALL_SPEED: 2.5, X_LIMIT: 8.2 } as const;

/** Raw silk. It does not hurt, it holds: in the air she reels you in, on a wall you cannot let go. */
export const SLIME = {
  WRIGGLES: 4,
  MORE_WRIGGLES: 2,
  MAX_WRIGGLES: 6,
  /** What is left of your steering inside it. */
  STEER: 0.2,
  /** Glued to a wall your grip cannot slip, so the line stretches this far past full. */
  MAX_OVERFILL: 0.4,
  /** Power from which an overstretched fling hits harder than a full one. */
  OVERFULL: 1.18,
  /** After tearing loose, a moment before a held key counts as a leap. */
  GRACE: 0.14,
  PATCH_RADIUS: 1.05,
  PATCH_LIFETIME: 9
} as const;

/** Spiked crawlers. They cannot be cut; they own the stretch of wall they are on. */
export const THORN = {
  HALF_HEIGHT: 1.2,
  DEPTH: 1.55,
  /** Kept between thorns on opposite walls, so there is always somewhere to go. */
  GAP: 10
} as const;

/** Winged grubs that hang in the shaft. Hold one and it sinks; kick off hard and it bursts. */
export const LANTERN = {
  RADIUS: 1.0,
  X_LIMIT: 4.6,
  RISE_SPEED: 6.5,
  /** Where your swing passes, so it is always nearly in your way. */
  HOVER: [-6, -3],
  LIFETIME: 12,
  /** Falling under your weight stretches the line about twice as fast as her climb does. */
  SINK_SPEED: 9,
  LATCH_REACH: 0.62,
  /** How far round from its armoured side the spikes reach (cosine). */
  ARMOUR_ARC: 0.2,
  SHY_TIME: 0.55,
  /** Her drop only crushes what is right beneath her; the rest it blows aside. */
  CRUSH_REACH: 1.9
} as const;
/** A landing, a climb, a duel, and the run between floors. */
export const SHAFT = {
  /** How far she runs from one floor to the next landing, and how fast. */
  RUN_HEIGHT: 58,
  RUN_SPEED: 27,
  /** The same between two climbs of one floor. */
  LEDGE_HEIGHT: 34,
  /** How much of her pace is left while you only dangle, and how much of that goes with the last of her legs. */
  DANGLE: 0.6,
  WEARY: 0.45,
  /** Seconds she will carry somebody who never pulls, and seconds after that in which she gives it up. */
  CARRIES: 5,
  GIVES_UP: 1.2,
  /** How far above you a beam must be before her line points at its gap: nearer than that, it is yours to find. */
  AIM: 8,
  /** Height of the first row of a climb above the landing, and where rows come into being. */
  FIRST_ROW: 9,
  SPAWN_Y: 30,
  /** Extra shaft after the last row before she turns on you. */
  LAST_STRETCH: 3,
  MOULT_TIME: 2.4,
  ENTER_TIME: 1.35
} as const;

/** Letting go on a climb. Rises about 1 row from a loose line, 5 from a taut one, 13 from a full one, 23 past full. */
export const SOAR = {
  SPEED: 6,
  SPEED_PER_TENSION: 72,
  /** All there ever is in a loose line. */
  HOP: 14,
  /** What there is on top the moment it is full, and the moment it is past full. */
  KICK_FULL: 6,
  KICK_PAST: 22,
  GRAVITY: 30,
  DRAG: 1.1,
  STEER: 74,
  /** As high as you get on screen; from there the shaft moves instead. */
  CEILING: 1.5
} as const;

/** Broken beams. */
export const BARRIER = {
  HALF_HEIGHT: 0.42,
  /** How fast a slide runs, in radians a second: there and back takes this into 2 pi. */
  SLIDE_RATE: 1.15
} as const;
/** A weaver's shuttle on its wire. Drawn exactly this size; what hurts is a little smaller. */
export const SHUTTLE = {
  HALF_LENGTH: 1.7,
  HALF_HEIGHT: 0.65,
  KINDNESS: 0.15,
  SPEED: 20,
  /** Seconds the wire shows before it is let go, the least there is between two wires, and how far below you its row may be. */
  WARNING: 1.5,
  APART: 0.8,
  PAST: 6
} as const;
/** Her web: how long she takes over it, the gap she leaves, how long before it can hurt, and what tearing it leaves of your speed. */
export const WEB = { WINDUP: 1.15, GAP: 6.4, SET_TIME: 0.3, TORN_SPEED: 0.55, SPACING: 11 } as const;
/** The lift: where it starts from, the furthest behind it ever is, and how it takes a knock. */
export const LIFT = { START_Y: -36, FURTHEST_Y: -24, ACCELERATION: 7, STALL_TIME: 1.5, HELD: 3, REACH: 0.7 } as const;
export const COCOON = { RADIUS: 1.45 } as const;

/** Holding a direction as you hit her sinks your teeth in. */
export const BITE = { CHEW_EVERY: 0.8, TIME: 1.2, TIME_WHEN_OPEN: 1.8, CLAW_TELL: 0.36, REACH: 1.9 } as const;
/** Tapping the same way twice in the air throws a thread to that wall. */
export const ZIP = { DOUBLE_TAP: 0.23, SPEED: 62, JOLT: 0.35 } as const;

/** The end of it: where you hang on, how long a line she hangs from, how long you must have held her for letting go to be meant, and how long a hold is for good. */
export const FINALE = { PERCH: { x: 0, y: 10.4 }, LINE_LENGTH: 13, MEANT_TIME: 0.5, KEEP_TIME: 11 } as const;

/** Those who live here, and what is in their rooms. Seconds, units, and units a second. */
export const GUESTS = {
  SILVERFISH: { RUN: 0.42, REACH: 15, BITES: 3, EATS: 0.5 },
  SHEARS: { CLOSE: 0.55, SPITE: 0.22, REST: 1.6, REACH: 1.3, RAIL: 4.5, SPEED: 9 },
  BELLHOP: { HEARS: 17, SPEED: 28, FUSE: 1.35, BLAST: 5.5 },
  LODGER: { JUMP: 0.45, BITE: 0.45, STAY: 12, SWINGS: 2.2, SPRING: 150, LIGHT: 12, SITS: 0.4 },
  MAITRE: { STRIKE: 0.5, FOLD: 3 },
  /** How far a throw moves him: loose, taut, full and past full. */
  SNAIL: { SHOVE: [0, 7, 13, 21], SPEED: 46, FUSS: 1.6 },
  LONG: { WARN: 1, SPEED: 15, BODY: 40, LOOKING: 28 },
  GRABBER: { REACH: 15, SPEED: 5, TAKES: 0.28, MORE: 0.6, PANICS: 7 },
  SLEEPER: { HEARS_UP: 24, HEARS_DOWN: 5, STIR: 0.8, SPEED: 8.5, STAY: 4.5 },
  RISER: { LIFT: 13, DRIFT: 2.4 },
  GATE: { SHUT: 0.9, HANG: 0.3 },
  SHEET: { CUT: 1 },
  CLOTH: { WEAVE: 2.8, CUT: 1.2 },
  KETTLE: { WHISTLE: 0.9, BLOW: 0.7 },
  /** Three of these to the bar. */
  CHANDELIER: { BEAT: 0.6, EDGE: 2.5 },
  CRADLES: { ASIDE: 0.9, WIDE: 3.4 },
  /** How far out of step they are with each other, and how long the lot of them are out when somebody blows the fuse. */
  LETTER: { DARK: 1.2, BUZZ: 0.4, LIT: 1.1, HALF_HEIGHT: 3, APART: 0.37, FUSED: 3 },
  DRAUGHT: { FORCE: 46, HALF_HEIGHT: 4.5 }
} as const;
/** With your head against something shut she cannot haul you through it, and waits: this long, and then it costs a strand. */
export const SHUT = { PATIENCE: 6, FIRST_IS_FREE_BELOW: 1 } as const;
/** Outside the building: how far out you can swing, how long you can bear the light, and how hard the line brings you back. */
export const OUTSIDE = {
  FURTHEST: 14, BEARS: 0.6, PULL: 26, FROM: 10.2,
  /** The wall is there for the first of the climb and the last of it. */
  STARTS: 8, ENDS: 8
} as const;
/** Half the height of one row of a map. */
export const ROW_HALF = 1.6;

/** Her own line, from above. Strands in it; seconds to fill yours up here; how fast you cross on nothing and on a full one; where you are and where she is; and seconds she takes to climb back and mend one, how much faster she comes for each that has gone, how far a cut of each strength shakes her down again, and how much slower she is for each she has had to mend. */
export const CUT = { HURRIES: 0.3, SHAKES: [0, 0.3, 0.55, 0.55], WINDED: 0.5, STRANDS: 4, FILLS: 0.9, SLOW: 15, FAST: 30, YOU_Y: 3.4, HER_Y: -9.5, HER_TOP: -3.2, CLIMBS: 4, WAITS: 1.4 } as const;
/** All the way down. How far, how fast, how fast with a wall in your hands and how long your hands can bear it; where you are on screen either way; and where what is coming up comes from. The speed is what you are up to by the end; you begin at so much of it. */
export const FALL = { DISTANCE: 345, SPEED: 29, AT_FIRST: 0.76, BRAKING: 12, BEARS: 1.5, YOU_Y: 4.5, BRAKED_Y: 8, HER_Y: 14.5, FROM_Y: -24, GONE_Y: 26 } as const;
/** The tune, the breath in which it breaks off, how long she listens, the start of that in which you are forgiven, and how much of the tune is gone by the top. */
export const HUSH = { HUMS: 3.6, FRETS: 0.4, STOPS: 0.8, LISTENS: 1.9, FORGIVES: 0.2, STARTS: 6 } as const;
/** The lift on her back. How far it can still come; seconds she has it, and seconds it has her; and seconds to a notch when nobody makes it worse. As the leg goes she tires: that much less of the first, and half that much of the last. When a foot goes: how long you have to do something about it, seconds of holding that side up with her that it takes, how much more a full line is worth at that, and how soon it must be done to have it up a tooth as well. */
export const TRUCE = { NOTCHES: 6, BRACED: 1.9, HEAVES: 0.9, TIRES: 0.4, NOTCH_TIME: 8, LIFT_Y: 13.2, NOTCH: 0.7, LEANS: 4.4, TAKES: 1.2, HEFTY: 1.7, PROMPT: 2.8 } as const;
/** Long, short, short. Seconds between beats, what each mends, how long she reaches for one she has dropped, how long she is still if you catch it, and what it costs if nobody does. */
export const LOOMING = { BEATS: [3.2, 2.1, 2.1], WIRE: 0.9, MENDS: 1, MENDS_LONG: 2, REACHES: 1.5, STILL: 2.4, GRIEF: 4, FALLS: 9, FROM: [0, 6, -6], CATCH: 2.2 } as const;
/** Half the width of her shadow, and how much of that is left by the end, seconds of day that cost a strand, how she swings, how much quicker by the end, and what a throw adds to that for each step of strength. How burnt you are before she minds, 0 to 1, and how hard she then leans to cover you; how much less of it you can bear by the end; and how burnt you must be, letting go, for it to count as brave. */
export const SHADE = { HALF: 5.4, NOON: 0.66, BURNS: 0.8, COOLS: 1, SWING: 1.6, WIND: 0.6, KNOCK: 10, MINDS: 0.4, COVERS: 16, HOTTER: 0.25, DARES: 0.65, FURTHEST: 6.4, MOST: 16, LEAST: 7 } as const;
