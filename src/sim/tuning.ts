/**
 * Every number that shapes how the fight feels, in one place.
 * Units are world units and seconds. The shaft is 20 wide; y is up.
 */

export const DT = 1 / 120;

export const ARENA = {
  /** Half-width of the shaft. */
  W: 10,
  TOP: 15,
  /** Lowest a clinging larva can slide before the wall just runs past it. */
  FLOOR: -13.2
} as const;

export const LARVA = {
  R: 0.42,
  HP: 4,
  GRAVITY: -40,
  STEER: 118,
  MAX_VX: 21,
  AIR_DRAG: 2.6,
  /** Pulling for a wall swings you out flat instead of dropping you. */
  STEER_GRAVITY: 0.34,
  /** Extra damping with no input, so letting go of the keys settles you. */
  IDLE_DRAG: 1.5,
  LEAP_VX: 24,
  LEAP_VY: 9,
  /** Pressing away this soon after releasing turns the fling into a leap. */
  LEAP_GRACE: 0.09,
  INVULN: 1.3
} as const;

export const LINE = {
  /** Length she keeps you dangling at. */
  HANG: 8.2,
  /** Slack she pays out while you pull for a wall. */
  PAYOUT: 9.5,
  PAY_RATE: 26,
  REEL_RATE: 15,
  STIFF: 46,
  DAMP: 5.5,
  /** Grabbing a wall fixes the line's length; this much more stretch fills it. */
  STRETCH: 11,
  TAUT: 0.45,
  FULL: 0.86,
  /** How long you can hold a full line before your grip slips. */
  HOLD: 1.5,
  SLIP_STUN: 0.55,
  /** Radius around a taut line that cuts brood. */
  CUT_R: 0.62
} as const;

export const FLING = {
  SPEED: 36,
  SPEED_PER_TENSION: 52,
  STEER: 16,
  MAX_T: 0.9,
  /** Below this the larva just hops off the wall. */
  MIN: 0.16
} as const;

export const WEAVER = {
  HOME_Y: 5.9,
  /** Mouth (where the line is held) relative to the thorax, head-down. */
  MOUTH: 2.75,
  HIT_R: 2.7,
  LEGS: 8,
  /** A taut fling costs her 1, a full one 2; catching her open adds 2, a whole leg. */
  LEG_HP: 4,
  /** The last two hold everything up, and take two clean hits each. */
  LAST_LEG_HP: 8,
  X_LIMIT: 5.2
} as const;

export interface ActTuning {
  /** Legs remaining at which this act ends. */
  until: number;
  climb: number;
  prowlSpeed: number;
  rest: readonly [number, number];
  spitWind: number;
  spitShots: number;
  spitSpread: number;
  dropWind: number;
  yankWind: number;
  recover: number;
  broodEvery: number;
  thornEvery: number;
  /** Most thorns on the walls at once. */
  thorns: number;
  thornCrawl: number;
  /** Chance that a thorn comes with a smear of slime down the other wall. */
  smear: number;
  /** How long she takes to wind a gummed larva in. */
  reelT: number;
  lanternEvery: number;
  /** Chance that a lantern is armoured down one side. */
  lanternSpike: number;
}

export const ACTS: readonly ActTuning[] = [
  {
    until: 5,
    climb: 6.2,
    prowlSpeed: 3.6,
    rest: [1.2, 1.9],
    spitWind: 1.0,
    spitShots: 1,
    spitSpread: 0,
    dropWind: 1.0,
    yankWind: 1.1,
    recover: 1.35,
    broodEvery: 0,
    thornEvery: 7.5,
    thorns: 1,
    thornCrawl: 2.2,
    smear: 0,
    reelT: 2.2,
    lanternEvery: 7,
    lanternSpike: 0
  },
  {
    until: 2,
    climb: 7.4,
    prowlSpeed: 5.0,
    rest: [0.85, 1.35],
    spitWind: 0.86,
    spitShots: 3,
    spitSpread: 0.26,
    dropWind: 0.86,
    yankWind: 1.0,
    recover: 1.15,
    broodEvery: 3.6,
    thornEvery: 5.5,
    thorns: 2,
    thornCrawl: 2.8,
    smear: 0.7,
    reelT: 1.9,
    lanternEvery: 7,
    lanternSpike: 0.7
  },
  {
    until: 0,
    climb: 8.6,
    prowlSpeed: 7.0,
    rest: [0.55, 0.9],
    spitWind: 0.72,
    spitShots: 3,
    spitSpread: 0.3,
    dropWind: 0.72,
    yankWind: 0.86,
    recover: 1.0,
    broodEvery: 3.3,
    thornEvery: 4.2,
    thorns: 2,
    thornCrawl: 3.4,
    smear: 0.8,
    reelT: 1.6,
    lanternEvery: 6,
    lanternSpike: 1
  }
];

export const SPIT = { SPEED: 30, R: 0.55, LOCK: 0.2, LIFE: 2.2 } as const;
export const DROP = {
  LOCK: 0.36,
  /** How fast her aim follows you: slower than you can leap, so moving always beats waiting. */
  CHASE: 11,
  SPEED: 76,
  BOTTOM: -8.2,
  HALF_W: 3.8,
  TRACK: 13,
  /** Her claws go before her: how far below and above the thorax they catch you. */
  REACH: 6.2,
  OVER: 1.6,
  X_LIMIT: 6.6,
  RETURN: 0.95,
  /** The jolt of her landing leaves a held line at least this tight. */
  JOLT: 0.62
} as const;
export const YANK = { HAUL: 52, BITE_R: 1.6, STAGGER: 1.7 } as const;
export const STAGGER = 1.5;
export const BROOD = { R: 0.62, FALL: 2.5, X: 8.2 } as const;

/** Raw silk. It does not hurt, it holds: in the air she reels you in, on a wall you cannot let go. */
export const SLIME = {
  WRIGGLES: 4,
  MORE: 2,
  MAX: 6,
  /** What is left of your steering inside it. */
  STEER: 0.2,
  /** Glued to a wall your grip cannot slip, so the line stretches this far past full. */
  EXTRA: 0.4,
  /** Power from which an overstretched fling hits harder than a full one. */
  OVERFULL: 1.18,
  /** After tearing loose, a moment before a held key counts as a leap. */
  GRACE: 0.14,
  PATCH_R: 1.05,
  PATCH_LIFE: 9
} as const;

/** Spiked crawlers. They cannot be cut; they own the stretch of wall they are on. */
export const THORN = {
  HALF: 1.2,
  DEPTH: 1.55,
  /** Kept between thorns on opposite walls, so there is always somewhere to go. */
  GAP: 10
} as const;

/** Winged grubs that hang in the shaft. Hold one and it sinks; kick off hard and it bursts. */
export const LANTERN = {
  R: 1.0,
  X: 4.6,
  RISE: 6.5,
  /** Where your swing passes, so it is always nearly in your way. */
  HOVER: [-6.6, -3.6],
  LIFE: 11,
  /** Falling under your weight stretches the line about twice as fast as her climb does. */
  SINK: 11,
  LATCH: 0.62,
  /** How far round from its armoured side the spikes reach (cosine). */
  ARC: 0.2,
  SHY: 0.55,
  /** Her drop only crushes what is right beneath her; the rest it blows aside. */
  CRUSH: 1.9
} as const;
export const SHIFT_T = 2.7;
