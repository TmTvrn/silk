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
  STEER_GRAVITY: 0.34,
  /** Extra damping with no input, so letting go of the keys settles you. */
  IDLE_DRAG: 1.5,
  /** Downward speed relative to the moving wall. */
  CRAWL: 3.5,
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
  HANG: 8.2,
  /** Slack she pays out while you pull for a wall. */
  PAYOUT: 9.5,
  PAYOUT_RATE: 26,
  REEL_RATE: 15,
  STIFFNESS: 46,
  DAMPING: 5.5,
  /** Grabbing a wall fixes the line's length; this much more stretch fills it. */
  STRETCH: 11,
  TAUT: 0.45,
  FULL: 0.86,
  /** How long you can hold a full line before the silk snaps. */
  GRIP_TIME: 1.5,
  EXTRA_POWER: 0.25,
  CLEAR_TIME: 2.1,
  REEL_IN: 12,
  SHORT_HANG: 3.5,
  SLIP_STUN: 0.55,
  /** Radius around a taut line that cuts brood. */
  CUT_RADIUS: 0.62
} as const;

export const RESCUE = { FALL: 0.55, TIED: 1, TOTAL: 1.75 } as const;

export const FLING = {
  SPEED: 36,
  SPEED_PER_TENSION: 52,
  STEER: 16,
  MAX_TIME: 0.9,
  /** Below this the larva just hops off the wall. */
  MIN_POWER: 0.16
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
  HOVER: [-6.6, -3.6],
  LIFETIME: 12,
  /** Falling under your weight stretches the line about twice as fast as her climb does. */
  SINK_SPEED: 11,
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
  /** Height of the first row of a climb above the landing, and where rows come into being. */
  FIRST_ROW: 9,
  SPAWN_Y: 30,
  /** Extra shaft after the last row before she turns on you. */
  LAST_STRETCH: 18,
  MOULT_TIME: 2.4,
  ENTER_TIME: 1.35
} as const;

/** Letting go on a climb. Rises about 12 units from a taut line, 30 from a full one, 43 overfull. */
export const SOAR = {
  SPEED: 14,
  SPEED_PER_TENSION: 52,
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
/** Her web: how long she takes over it, the gap she leaves, how long before it can hurt, and what tearing it leaves of your speed. */
export const WEB = { WINDUP: 1.15, GAP: 6.4, SET_TIME: 0.3, TORN_SPEED: 0.55, SPACING: 11 } as const;
/** The lift: where it starts from, the furthest behind it ever is, and how it takes a knock. */
export const LIFT = { START_Y: -36, FURTHEST_Y: -19, ACCELERATION: 7, STALL_TIME: 1.5, REACH: 0.7 } as const;
export const COCOON = { RADIUS: 1.45 } as const;

/** Holding a direction as you hit her sinks your teeth in. */
export const BITE = { CHEW_EVERY: 0.3, TIME: 1.2, TIME_WHEN_OPEN: 1.8, CLAW_TELL: 0.36, REACH: 1.9 } as const;
/** Tapping the same way twice in the air throws a thread to that wall. */
export const ZIP = { DOUBLE_TAP: 0.23, SPEED: 62, JOLT: 0.35 } as const;

/** The end of it: where you hang on, how long a line she hangs from, how long you must have held her for letting go to be meant, and how long a hold is for good. */
export const FINALE = { PERCH: { x: 0, y: 10.4 }, LINE_LENGTH: 13, MEANT_TIME: 0.5, KEEP_TIME: 11 } as const;
