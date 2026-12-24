/**
 * The Hotel Mori, floor by floor: eight floors, eight legs.
 *
 * Each floor is a climb (she is out of sight above and the shaft is the
 * trouble) and then a duel (she turns round, and you take a leg off her).
 * Both are drawn here as they look in the game, top row reached last.
 * One row is 3 units of shaft, one column 2 units of its width.
 *
 *   #  a broken beam wrapped in spikes. Leave a gap of at least three columns.
 *   =  the same on a runner, sliding from wall to wall. Only its length matters.
 *   <  a thorn crawling down the left wall        >  down the right wall
 *   o  one of her brood on its thread
 *   *  a lantern   [  armoured on its left   ]  armoured on its right
 *   (  a smear of slime on the left wall          )  on the right wall
 *   }  a shuttle, shot from the left wall     {  from the right. It crosses at the
 *      height you hang at as its row gets there, whatever else is on the row:
 *      leave somewhere to roll up to, or a wall to be under it on.
 *   @  someone she has wrapped up. Touch to free. Three to a floor.
 *
 * Climbs run once. Duels repeat until the leg is off, and have no beams in
 * them: she needs the room.
 */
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
  /** Speed of what comes up after you on the climb, 0 for nothing. Faster than she hauls: hanging about is not an option. */
  liftSpeed: number;
  /** Webs strung in one go. */
  webs: number;
  /** Her opening moves, in order; after that she picks from the same ones. */
  openingMoves: readonly Attack[];
  /** The same again from when the leg is half gone. */
  angryMoves: readonly Attack[];
  climbMap: readonly string[];
  duelMap: readonly string[];
}

export const ROW_HEIGHT = 3;
export const COLUMNS = 10;
export const columnX = (c: number): number => -9 + c * 2;

export const FLOORS: readonly FloorPlan[] = [
  {
    name: "Lobby",
    legHp: 12, haulSpeed: 5, climbSpeed: 6, prowlSpeed: 5.5, rest: [1.3, 1.9],
    spitWindup: 1.05, spitShots: 1, spitSpread: 0, spitChain: 1,
    dropWindup: 1.1, dropChain: 1, dropRecovery: 1.4, yankWindup: 1.2, reelTime: 2.4, thornCrawl: 2, snipeEvery: 0,
    liftSpeed: 0, webs: 0, openingMoves: ["spit", "spit"], angryMoves: ["drop", "spit", "spit"],
    climbMap: [
      "..........",
      "..........",
      "###....###",
      "..........",
      "..........",
      ".........@",
      "..........",
      "#####.....",
      "..........",
      "..........",
      "@.........",
      "..........",
      ".....#####",
      "..........",
      "..........",
      "....@.....",
      "..........",
      "####......",
      "..........",
      ".........."
    ],
    duelMap: ["..........", ".........."]
  },
  {
    name: "Linen",
    legHp: 14, haulSpeed: 5, climbSpeed: 6.2, prowlSpeed: 6, rest: [1.2, 1.8],
    spitWindup: 1.0, spitShots: 1, spitSpread: 0, spitChain: 1,
    dropWindup: 1.06, dropChain: 1, dropRecovery: 1.4, yankWindup: 1.2, reelTime: 2.3, thornCrawl: 2, snipeEvery: 0,
    liftSpeed: 0, webs: 0, openingMoves: ["spit", "drop", "spit"], angryMoves: ["drop", "spit", "spit"],
    climbMap: [
      "..........",
      "..........",
      "..o.o.o...",
      ".........@",
      "######....",
      "..........",
      "....o.....",
      "......o...",
      "..........",
      "....######",
      "..........",
      "..........",
      "}.........",
      "..........",
      "{.........",
      "..........",
      "@.........",
      "..o....o..",
      "....oo....",
      "..........",
      "###...####",
      "..........",
      "..........",
      ".....o....",
      "....@.....",
      ".....o....",
      "..........",
      "######....",
      "..........",
      "..........",
      "...o......",
      "..........",
      "..........",
      "..........",
      "}.........",
      "##......##",
      "..........",
      ".........."
    ],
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
    legHp: 16, haulSpeed: 5.2, climbSpeed: 6.6, prowlSpeed: 6.5, rest: [1.1, 1.7],
    spitWindup: 0.95, spitShots: 1, spitSpread: 0, spitChain: 1,
    dropWindup: 0.96, dropChain: 1, dropRecovery: 1.3, yankWindup: 1.1, reelTime: 2.2, thornCrawl: 2.2, snipeEvery: 0,
    liftSpeed: 6.1, webs: 0, openingMoves: ["yank", "spit", "drop", "yank"], angryMoves: ["yank", "drop", "yank", "spit"],
    climbMap: [
      "..........",
      "..........",
      "@.........",
      "######....",
      "..........",
      "..........",
      ".......o..",
      "....*.....",
      "..........",
      "....######",
      "..........",
      ".........@",
      "..o.......",
      "...o......",
      "..........",
      "###...####",
      "..........",
      "..........",
      "......*...",
      "..........",
      "#####.....",
      "..........",
      "....@.....",
      "..........",
      ".....#####",
      "..........",
      "..........",
      "}..*......",
      "..........",
      ".........."
    ],
    duelMap: [
      "..........",
      "..........",
      "..........",
      "..o.......",
      "..........",
      "..........",
      "..........",
      "..........",
      "....*.....",
      "..........",
      "..........",
      ".......o..",
      "..........",
      "..........",
      "..........",
      ".........."
    ]
  },
  {
    name: "Ballroom",
    legHp: 16, haulSpeed: 5.4, climbSpeed: 7, prowlSpeed: 7.5, rest: [1.0, 1.5],
    spitWindup: 0.9, spitShots: 1, spitSpread: 0, spitChain: 3,
    dropWindup: 0.92, dropChain: 1, dropRecovery: 1.25, yankWindup: 1.05, reelTime: 2.0, thornCrawl: 2.6, snipeEvery: 0,
    liftSpeed: 0, webs: 0, openingMoves: ["spit", "drop", "yank", "spit"], angryMoves: ["spit", "drop", "spit", "yank"],
    climbMap: [
      "..........",
      "..........",
      "<.........",
      "....@.....",
      "..........",
      ".....#####",
      "..........",
      ".........>",
      "..........",
      "@.....*...",
      "======....",
      "..........",
      ".........>",
      "..........",
      "..........",
      "..o.o.o...",
      "...o.o....",
      "..........",
      "....======",
      "..........",
      "<.........",
      "..........",
      "..........",
      "#####.....",
      "..........",
      ".........>",
      "..........",
      ".........@",
      "..........",
      "......====",
      "..........",
      "..........",
      "<.........",
      "..........",
      "{.........",
      "<.........",
      "..........",
      "}.........",
      "..........",
      "###....###",
      "..........",
      "..........",
      "{.........",
      "..........",
      "}...*.....",
      "..........",
      "..........",
      "{.........",
      "..........",
      "<........>",
      "..........",
      "}.........",
      "..........",
      ".........."
    ],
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
    legHp: 18, haulSpeed: 5.6, climbSpeed: 7.2, prowlSpeed: 8, rest: [0.95, 1.4],
    spitWindup: 0.92, spitShots: 3, spitSpread: 0.27, spitChain: 1,
    dropWindup: 0.96, dropChain: 1, dropRecovery: 1.2, yankWindup: 1.06, reelTime: 1.9, thornCrawl: 2.6, snipeEvery: 8,
    liftSpeed: 0, webs: 0, openingMoves: ["spit", "yank", "drop", "spit"], angryMoves: ["spit", "drop", "spit", "yank", "drop"],
    climbMap: [
      "..........",
      "..........",
      ".........@",
      "(....#####",
      "..........",
      "..........",
      "<.........",
      "..........",
      "..........",
      "#######...",
      "..........",
      "..........",
      "...*......",
      "@.........",
      "..........",
      "(..#######",
      "..........",
      "..........",
      ".........>",
      "(.........",
      "..........",
      "###...####",
      "..........",
      "..........",
      "{.........",
      "..........",
      "....@.....",
      "..o.....o.",
      "..........",
      "#####.....",
      ".........)",
      "..........",
      "..........",
      "..........",
      "..........",
      "....######",
      "..........",
      ".........."
    ],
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
    legHp: 20, haulSpeed: 5.8, climbSpeed: 7.4, prowlSpeed: 8.5, rest: [0.85, 1.3],
    spitWindup: 0.88, spitShots: 3, spitSpread: 0.28, spitChain: 1,
    dropWindup: 0.92, dropChain: 2, dropRecovery: 1.25, yankWindup: 0.98, reelTime: 1.8, thornCrawl: 2.8, snipeEvery: 0,
    liftSpeed: 0, webs: 0, openingMoves: ["drop", "spit", "drop", "yank"], angryMoves: ["drop", "yank", "drop", "spit"],
    climbMap: [
      "..........",
      "..........",
      "o.o.o.o.o.",
      "....@.....",
      ".o.o.o.o.o",
      "..........",
      "#####.....",
      "..........",
      ".....*....",
      "..........",
      "....======",
      "..........",
      "..o.o.o...",
      ".o.o.o....",
      "@.........",
      "..........",
      "}.........",
      "..........",
      "###...####",
      "..........",
      "...]......",
      "..........",
      "<.........",
      "..........",
      "======....",
      "..........",
      "..........",
      "...oooo.o.",
      ".........@",
      "...oooo...",
      "..........",
      "######....",
      "..........",
      "......*...",
      "..........",
      ".........."
    ],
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
    legHp: 22, haulSpeed: 6, climbSpeed: 7.8, prowlSpeed: 9, rest: [0.75, 1.15],
    spitWindup: 0.8, spitShots: 3, spitSpread: 0.3, spitChain: 1,
    dropWindup: 0.82, dropChain: 1, dropRecovery: 1.1, yankWindup: 0.94, reelTime: 1.7, thornCrawl: 3, snipeEvery: 4.5,
    liftSpeed: 0, webs: 1, openingMoves: ["weave", "spit", "weave", "yank"], angryMoves: ["weave", "drop", "weave", "spit", "yank"],
    climbMap: [
      "..........",
      "..........",
      ".........@",
      "#######...",
      "..........",
      "..o.......",
      "<...o.....",
      "......o..)",
      "..........",
      "..........",
      "...=======",
      "..........",
      "..........",
      "}...[.....",
      "..........",
      "###...####",
      "..........",
      "(.........",
      "..o.@.o...",
      ".........)",
      "..........",
      "=======...",
      "..........",
      "..........",
      ".........>",
      "(.........",
      "..........",
      "######....",
      "..........",
      "@.........",
      "<...*.....",
      "..........",
      "..........",
      "###....###",
      "..........",
      "}.........",
      "..........",
      "{.........",
      "..........",
      "..o.oo.o..",
      "..........",
      "#####.....",
      "..........",
      ".........."
    ],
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
    legHp: 24, haulSpeed: 6.4, climbSpeed: 8.4, prowlSpeed: 10, rest: [0.6, 0.95],
    spitWindup: 0.74, spitShots: 3, spitSpread: 0.3, spitChain: 2,
    dropWindup: 0.76, dropChain: 2, dropRecovery: 1.1, yankWindup: 0.88, reelTime: 1.6, thornCrawl: 3.4, snipeEvery: 3.5,
    liftSpeed: 7.2, webs: 2, openingMoves: ["drop", "spit", "weave", "yank"], angryMoves: ["weave", "drop", "yank", "weave", "spit"],
    climbMap: [
      "..........",
      "..........",
      "....@.....",
      "###....###",
      "..........",
      "..........",
      "..........",
      ".....*....",
      "..........",
      "....######",
      "..........",
      "@.........",
      "..........",
      "..........",
      "=====.....",
      "..........",
      "..........",
      "..o.o.....",
      "....o.o...",
      "..........",
      "..........",
      "....######",
      "..........",
      "..........",
      "....].....",
      "..........",
      "######....",
      "..........",
      ".........@",
      "..........",
      "}.........",
      "..........",
      "..........",
      "###....###",
      "..........",
      "..........",
      "<.........",
      "..........",
      "######....",
      "..........",
      "..........",
      "{...*.....",
      "..........",
      "....######",
      "..........",
      ".........."
    ],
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
export const COCOONS_PER_FLOOR = 3;
/** All the others there are to let out. */
export const SIBLINGS = FLOORS.length * COCOONS_PER_FLOOR;
/** The floor whose leg has just gone, by how many she has left. */
export const floorOfLeg = (left: number): number => FLOORS.length - 1 - left;
/** Which leg each floor costs her: she is left hanging by the uppermost. */
export const LEG_ORDER = [1, 5, 2, 6, 0, 4, 3, 7] as const;
