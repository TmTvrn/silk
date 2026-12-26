/**
 * The Hotel Mori, floor by floor: eight floors, eight legs.
 *
 * Each floor is a climb or two (she is out of sight above and the shaft is the
 * trouble) and then a duel (she turns round, and you take a leg off her). The
 * climbs are drawn in ascents.ts, which says what the marks mean. The duel maps
 * are here. They repeat until the leg is off, and have no beams in them: she
 * needs the room.
 */
import type { Ascent } from "./ascents.ts";
import { BALLROOM, KITCHENS, LINEN, LOBBY, LOOM, NURSERY, ROOF, WINTER_GARDEN } from "./ascents.ts";
import type { Attack } from "./types.ts";

export interface FloorPlan {
  name: string;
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
    name: "Lobby",
    legHp: 14, haulSpeed: 5, climbSpeed: 6, prowlSpeed: 5.5, rest: [1.3, 1.9],
    spitWindup: 1.05, spitShots: 1, spitSpread: 0, spitChain: 1,
    dropWindup: 1.1, dropChain: 1, dropRecovery: 1.4, yankWindup: 1.2, reelTime: 2.4, thornCrawl: 2, snipeEvery: 0,
    webs: 0, openingMoves: ["spit", "spit"], angryMoves: ["drop", "spit", "spit"],
    ascents: LOBBY,
    duelMap: ["..........", ".........."]
  },
  {
    name: "Linen",
    legHp: 18, haulSpeed: 5, climbSpeed: 6.2, prowlSpeed: 6, rest: [1.2, 1.8],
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
    name: "Kitchens",
    legHp: 22, haulSpeed: 5.2, climbSpeed: 6.6, prowlSpeed: 6.5, rest: [1.1, 1.7],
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
      "....B.....",
      "..........",
      "..........",
      "....*.....",
      "..........",
      "..........",
      "..........",
      ".........."
    ]
  },
  {
    name: "Ballroom",
    legHp: 22, haulSpeed: 5.4, climbSpeed: 7, prowlSpeed: 7.5, rest: [1.0, 1.5],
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
    name: "Winter Garden",
    legHp: 24, haulSpeed: 5.6, climbSpeed: 7.2, prowlSpeed: 8, rest: [0.95, 1.4],
    spitWindup: 0.92, spitShots: 3, spitSpread: 0.27, spitChain: 1,
    dropWindup: 0.96, dropChain: 1, dropRecovery: 1.2, yankWindup: 1.06, reelTime: 1.9, thornCrawl: 2.6, snipeEvery: 8,
    webs: 0, openingMoves: ["embrace", "spit", "yank", "embrace"], angryMoves: ["embrace", "drop", "waltz", "embrace", "spit"],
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
    name: "Nursery",
    legHp: 24, haulSpeed: 5.8, climbSpeed: 7.4, prowlSpeed: 8.5, rest: [0.85, 1.3],
    spitWindup: 0.88, spitShots: 3, spitSpread: 0.28, spitChain: 1,
    dropWindup: 0.92, dropChain: 2, dropRecovery: 1.25, yankWindup: 0.98, reelTime: 1.8, thornCrawl: 2.8, snipeEvery: 0,
    webs: 0, openingMoves: ["drop", "spit", "slack", "yank"], angryMoves: ["drop", "waltz", "drop", "spit"],
    ascents: NURSERY,
    duelMap: [
      "..........",
      "..o....o..",
      "..........",
      "..........",
      "..........",
      "....]o....",
      "..........",
      "..........",
      "..........",
      "<.....o...",
      "..........",
      "..........",
      "...o......",
      "..........",
      "..........",
      "......*...",
      "..........",
      ".......o..",
      "..........",
      "........o.",
      "..........",
      ".........."
    ]
  },
  {
    name: "Loom",
    legHp: 26, haulSpeed: 6, climbSpeed: 7.8, prowlSpeed: 9, rest: [0.75, 1.15],
    spitWindup: 0.8, spitShots: 3, spitSpread: 0.3, spitChain: 1,
    dropWindup: 0.82, dropChain: 1, dropRecovery: 1.1, yankWindup: 0.94, reelTime: 1.7, thornCrawl: 3, snipeEvery: 4.5,
    webs: 1, openingMoves: ["weave", "spit", "slack", "yank"], angryMoves: ["weave", "waltz", "drop", "weave", "spit"],
    ascents: LOOM,
    duelMap: [
      "..........",
      "..........",
      "<........)",
      "..........",
      "..o.......",
      "..........",
      "..........",
      "....[.....",
      "..........",
      "..........",
      "......o...",
      "..........",
      "(........>",
      "..........",
      "..........",
      "..........",
      "...o......",
      "..........",
      "..........",
      ".........."
    ]
  },
  {
    name: "Roof",
    legHp: 28, haulSpeed: 6.4, climbSpeed: 8.4, prowlSpeed: 10, rest: [0.6, 0.95],
    spitWindup: 0.74, spitShots: 3, spitSpread: 0.3, spitChain: 2,
    dropWindup: 0.76, dropChain: 2, dropRecovery: 1.1, yankWindup: 0.88, reelTime: 1.6, thornCrawl: 3.4, snipeEvery: 3.5,
    webs: 2, openingMoves: ["drop", "spit", "weave", "waltz"], angryMoves: ["weave", "drop", "slack", "weave", "waltz", "spit"],
    ascents: ROOF,
    duelMap: [
      "..........",
      "<.........",
      "..........",
      "..o.......",
      "..........",
      "......o...",
      "..........",
      "....].....",
      "..........",
      "..........",
      "(........>",
      "..........",
      "...o......",
      "..........",
      "....*.....",
      "..........",
      "..........",
      ".........."
    ]
  }
];

/** You shed your skin on reaching these floors, and are something more each time. */
export const MOULT_FLOORS = [2, 4, 6] as const;
export const instarAt = (floor: number): number => MOULT_FLOORS.filter((f) => floor >= f).length;
export const STRANDS_BY_INSTAR = [3, 4, 4, 5] as const;
/** Who is wrapped up on each floor. */
export const livingOn = (floor: number): readonly number[] => (FLOORS[floor]?.ascents ?? []).flatMap((a) => a.who);
export const floorOf = (sibling: number): number => FLOORS.findIndex((_, f) => livingOn(f).includes(sibling));
/** All the others there are to let out. */
export const SIBLINGS = FLOORS.reduce((n, _, f) => n + livingOn(f).length, 0);
/** The floor whose leg has just gone, by how many she has left. */
export const floorOfLeg = (left: number): number => FLOORS.length - 1 - left;
/** Which leg each floor costs her: she is left hanging by the uppermost. */
export const LEG_ORDER = [1, 5, 2, 6, 0, 4, 3, 7] as const;
