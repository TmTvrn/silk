/**
 * The Hotel Mori, floor by floor: nine floors, eight legs, and a long way down in the
 * middle.
 *
 * Each floor is two or three climbs (she is out of sight above and the shaft is the
 * trouble) and then a duel (she turns round, and you take a leg off her). The
 * climbs are drawn in climbs/, a file to a floor; marks.ts says what the marks mean. The duel maps
 * are here. They repeat until the leg is off, and have no beams in them: she
 * needs the room.
 */
import { afterHours } from "./climbs/afterHours.ts";
import { BALLROOM } from "./climbs/ballroom.ts";
import { CELLAR } from "./climbs/cellar.ts";
import { KITCHENS } from "./climbs/kitchens.ts";
import { LINEN } from "./climbs/linen.ts";
import { LOBBY } from "./climbs/lobby.ts";
import { LOOM } from "./climbs/loom.ts";
import type { Ascent } from "./climbs/marks.ts";
import { NURSERY } from "./climbs/nursery.ts";
import { ROOF } from "./climbs/roof.ts";
import { WINTER_GARDEN } from "./climbs/winterGarden.ts";
import type { Attack, Difficulty } from "./types.ts";

/** What is asked of you for one of her last three legs, once she has stopped fighting (weaver/last.ts). */
export type Last = "truce" | "loom" | "shade";

export interface FloorPlan {
  name: string;
  /** Which of her legs is lost here. On one floor she is not to be met at all. */
  leg: number | null;
  last: Last | null;
  /** Instead of going on up when it is gone, you go over her, and then all the way down. */
  falls: boolean;
  /** The others who are here, but are not hung up on the climbs. */
  also: readonly number[];
  /** What the leg she loses here can take, in two halves: the knee goes, and then the hip. A taut hit is 1, a full one 2, past full 3, and catching her open adds 1. */
  legHp: number;
  /** Units a second she climbs: hauling you up the shaft, and while you fight. */
  haulSpeed: number;
  climbSpeed: number;
  prowlSpeed: number;
  rest: readonly [number, number];
  spitWindup: number;
  spitShots: number;
  spitSpread: number;
  /** Volleys in one go, each aimed afresh. */
  spitChain: number;
  dropWindup: number;
  /** Drops in one go; only the last one leaves her open for long. */
  dropChain: number;
  dropRecovery: number;
  yankWindup: number;
  reelTime: number;
  thornCrawl: number;
  /** Seconds between shots from above during the climb, 0 for none. */
  snipeEvery: number;
  /** Webs strung in one go. */
  webs: number;
  /** Her opening moves, in order; after that she picks from the same ones. */
  openingMoves: readonly Attack[];
  /** The same again from when the leg is half gone. */
  angryMoves: readonly Attack[];
  /** The climbs, in order, with a landing between them. */
  ascents: readonly Ascent[];
  duelMap: readonly string[];
}

export const ROW_HEIGHT = 3;
export const COLUMNS = 10;
export const columnX = (c: number): number => -9 + c * 2;

export const FLOORS: readonly FloorPlan[] = [
  {
    name: "Lobby", leg: 1, last: null, falls: false, also: [],
    legHp: 18, haulSpeed: 5, climbSpeed: 6, prowlSpeed: 5.5, rest: [1.3, 1.9],
    spitWindup: 1.05, spitShots: 1, spitSpread: 0, spitChain: 1,
    dropWindup: 1.1, dropChain: 1, dropRecovery: 1.4, yankWindup: 1.2, reelTime: 2.4, thornCrawl: 2, snipeEvery: 0,
    webs: 0, openingMoves: ["spit", "spit"], angryMoves: ["drop", "spit", "spit"],
    ascents: LOBBY,
    duelMap: ["..........", ".........."]
  },
  {
    name: "Linen", leg: 5, last: null, falls: false, also: [],
    legHp: 24, haulSpeed: 5, climbSpeed: 6.2, prowlSpeed: 6, rest: [1.2, 1.8],
    spitWindup: 1.0, spitShots: 1, spitSpread: 0, spitChain: 1,
    dropWindup: 1.06, dropChain: 1, dropRecovery: 1.4, yankWindup: 1.2, reelTime: 2.3, thornCrawl: 2, snipeEvery: 0,
    webs: 0, openingMoves: ["spit", "slack", "drop", "spit"], angryMoves: ["slack", "drop", "spit", "slack"],
    ascents: LINEN,
    duelMap: [
      "..........",
      "..........",
      "..........",
      "..o.......",
      "..........",
      "..........",
      "..........",
      "..........",
      "......o...",
      "..........",
      "..........",
      ".........."
    ]
  },
  {
    name: "Kitchens", leg: 2, last: null, falls: false, also: [],
    legHp: 30, haulSpeed: 5.2, climbSpeed: 6.6, prowlSpeed: 6.5, rest: [1.1, 1.7],
    spitWindup: 0.95, spitShots: 1, spitSpread: 0, spitChain: 1,
    dropWindup: 0.96, dropChain: 1, dropRecovery: 1.3, yankWindup: 1.1, reelTime: 2.2, thornCrawl: 2.2, snipeEvery: 0,
    webs: 0, openingMoves: ["spit", "yank", "spit", "drop"], angryMoves: ["spit", "yank", "slack", "spit", "drop"],
    ascents: KITCHENS,
    duelMap: [
      "..........",
      "..........",
      "..........",
      "..o.......",
      "..........",
      "..........",
      "..........",
      "..........",
      "......B...",
      "..........",
      "..........",
      "....*.....",
      "..........",
      "..........",
      "...B......",
      ".........."
    ]
  },
  {
    name: "Ballroom", leg: 6, last: null, falls: false, also: [],
    legHp: 30, haulSpeed: 5.4, climbSpeed: 7, prowlSpeed: 7.5, rest: [1.0, 1.5],
    spitWindup: 0.9, spitShots: 1, spitSpread: 0, spitChain: 3,
    dropWindup: 0.92, dropChain: 1, dropRecovery: 1.25, yankWindup: 1.05, reelTime: 2.0, thornCrawl: 2.6, snipeEvery: 0,
    webs: 0, openingMoves: ["waltz", "spit", "drop", "yank"], angryMoves: ["waltz", "drop", "spit", "waltz", "yank"],
    ascents: BALLROOM,
    duelMap: [
      "..........",
      "..........",
      "<.........",
      "..........",
      "..........",
      "..........",
      "..........",
      "..........",
      "......*...",
      "..........",
      "..........",
      ".........>",
      "..........",
      "..........",
      "..........",
      "..o.......",
      "..........",
      ".......o..",
      "..........",
      "..........",
      ".........."
    ]
  },
  {
    name: "Winter Garden", leg: 0, last: null, falls: true, also: [27, 28, 29],
    legHp: 32, haulSpeed: 5.6, climbSpeed: 7.2, prowlSpeed: 8, rest: [0.95, 1.4],
    spitWindup: 0.92, spitShots: 3, spitSpread: 0.27, spitChain: 1,
    dropWindup: 0.96, dropChain: 1, dropRecovery: 1.2, yankWindup: 1.06, reelTime: 1.9, thornCrawl: 2.6, snipeEvery: 8,
    webs: 1, openingMoves: ["embrace", "spit", "yank", "embrace"], angryMoves: ["embrace", "drop", "weave", "embrace", "spit"],
    ascents: WINTER_GARDEN,
    duelMap: [
      "..........",
      "..........",
      "<........)",
      "..........",
      "..........",
      "..........",
      "..........",
      "..o.......",
      "..........",
      "..........",
      "....*.....",
      "..........",
      "..........",
      "(........>",
      "..........",
      "..........",
      "..........",
      "......o...",
      "..........",
      ".........."
    ]
  },
  {
    name: "Cellar", leg: 4, last: "truce", falls: false, also: [],
    legHp: 9, haulSpeed: 5.4, climbSpeed: 0, prowlSpeed: 8.5, rest: [0.85, 1.3],
    spitWindup: 0.88, spitShots: 3, spitSpread: 0.28, spitChain: 1,
    dropWindup: 0.92, dropChain: 2, dropRecovery: 1.25, yankWindup: 0.98, reelTime: 1.8, thornCrawl: 2.8, snipeEvery: 0,
    webs: 0, openingMoves: [], angryMoves: [],
    ascents: CELLAR,
    duelMap: ["..........", ".........."]
  },
  {
    name: "Nursery", leg: null, last: null, falls: false, also: [],
    legHp: 0, haulSpeed: 5.8, climbSpeed: 7.4, prowlSpeed: 8.5, rest: [0.85, 1.3],
    spitWindup: 0.88, spitShots: 3, spitSpread: 0.28, spitChain: 1,
    dropWindup: 0.92, dropChain: 2, dropRecovery: 1.25, yankWindup: 0.98, reelTime: 1.8, thornCrawl: 2.8, snipeEvery: 0,
    webs: 0, openingMoves: [], angryMoves: [],
    ascents: NURSERY,
    duelMap: ["..........", ".........."]
  },
  {
    name: "Loom", leg: 3, last: "loom", falls: false, also: [30, 31, 32],
    legHp: 20, haulSpeed: 6, climbSpeed: 7.8, prowlSpeed: 9, rest: [0.75, 1.15],
    spitWindup: 0.8, spitShots: 3, spitSpread: 0.3, spitChain: 1,
    dropWindup: 0.82, dropChain: 1, dropRecovery: 1.1, yankWindup: 0.94, reelTime: 1.7, thornCrawl: 3, snipeEvery: 4.5,
    webs: 0, openingMoves: [], angryMoves: [],
    ascents: LOOM,
    duelMap: ["..........", ".........."]
  },
  {
    name: "Roof", leg: 7, last: "shade", falls: false, also: [],
    legHp: 20, haulSpeed: 6.4, climbSpeed: 8.4, prowlSpeed: 10, rest: [0.6, 0.95],
    spitWindup: 0.74, spitShots: 3, spitSpread: 0.3, spitChain: 2,
    dropWindup: 0.76, dropChain: 2, dropRecovery: 1.1, yankWindup: 0.88, reelTime: 1.6, thornCrawl: 3.4, snipeEvery: 3.5,
    webs: 0, openingMoves: [], angryMoves: [],
    ascents: ROOF,
    duelMap: ["..........", ".........."]
  }
];

/** The same nine, for somebody who has been to the top of them. */
const LATE = FLOORS.map(afterHours);
export const plansFor = (difficulty: Difficulty): readonly FloorPlan[] => (difficulty === "late" ? LATE : FLOORS);

/** You shed your skin on reaching these floors, and are something more each time. */
export const MOULT_FLOORS = [2, 4, 7] as const;
export const instarAt = (floor: number): number => MOULT_FLOORS.filter((f) => floor >= f).length;
export const STRANDS_BY_INSTAR = [3, 4, 4, 5] as const;
/** Who is wrapped up on each floor. */
export const livingOn = (floor: number): readonly number[] => {
  const plan = FLOORS[floor];
  return plan ? [...plan.ascents.flatMap((a) => a.who), ...plan.also] : [];
};
export const floorOf = (sibling: number): number => FLOORS.findIndex((_, f) => livingOn(f).includes(sibling));
/** All the others there are to let out. */
export const SIBLINGS = FLOORS.reduce((n, _, f) => n + livingOn(f).length, 0);

/** What is under the street. You get to it sixth, by falling. */
const CELLAR_FLOOR = FLOORS.findIndex((f) => f.last === "truce");
/** How far up the building a floor is, counting from the bottom of it. The rest are numbered as you come to them. */
export const storeyOf = (floor: number): number => (floor === CELLAR_FLOOR ? 0 : floor < CELLAR_FLOOR ? floor + 1 : floor);

/** Where each leg is lost. */
export const floorOfLeg = (leg: number): number => FLOORS.findIndex((f) => f.leg === leg);
/** The leg you are after: this floor's, or the next one there is. She is left hanging by the uppermost. */
export const legAt = (floor: number): number => FLOORS.slice(floor).find((f) => f.leg !== null)?.leg ?? 7;
/** What a leg can take, whole. */
export const wholeLeg = (leg: number): number => FLOORS[floorOfLeg(leg)]?.legHp ?? 2;
