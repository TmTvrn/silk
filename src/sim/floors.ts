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
 *   @  someone she has wrapped up. Touch to free. Three to a floor.
 *
 * Climbs run once. Duels repeat until the leg is off, and have no beams in
 * them: she needs the room.
 */
import type { Attack } from "./types.ts";

export interface Floor {
  name: string;
  /** What the leg she loses here can take. A taut hit is 1, a full one 2, catching her open adds 2. */
  leg: number;
  /** Units a second she climbs: hauling you up the shaft, and while you fight. */
  haul: number;
  climb: number;
  prowlSpeed: number;
  rest: readonly [number, number];
  spitWind: number;
  spitShots: number;
  spitSpread: number;
  /** Volleys in one go, each aimed afresh. */
  spitChain: number;
  dropWind: number;
  /** Drops in one go; only the last one leaves her open for long. */
  dropChain: number;
  recover: number;
  yankWind: number;
  reelT: number;
  thornCrawl: number;
  /** Seconds between shots from above during the climb, 0 for none. */
  snipe: number;
  /** Speed of what comes up after you on the climb, 0 for nothing. Faster than she hauls: hanging about is not an option. */
  lift: number;
  /** Webs strung in one go. */
  webs: number;
  /** Her opening moves, in order; after that she picks from the same ones. */
  deck: readonly Attack[];
  /** The same again from when the leg is half gone. */
  turn: readonly Attack[];
  up: readonly string[];
  duel: readonly string[];
}

export const ROW = 3;
export const COLS = 10;
export const colX = (c: number): number => -9 + c * 2;

export const FLOORS: readonly Floor[] = [
  {
    name: "Lobby",
    leg: 14, haul: 5, climb: 6, prowlSpeed: 5.5, rest: [1.3, 1.9],
    spitWind: 1.05, spitShots: 1, spitSpread: 0, spitChain: 1,
    dropWind: 1.1, dropChain: 1, recover: 1.4, yankWind: 1.2, reelT: 2.4, thornCrawl: 2, snipe: 0,
    lift: 0, webs: 0, deck: ["spit", "spit"], turn: ["drop", "spit", "spit"],
    up: [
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
    duel: ["..........", ".........."]
  },
  {
    name: "Linen",
    leg: 17, haul: 5, climb: 6.2, prowlSpeed: 6, rest: [1.2, 1.8],
    spitWind: 1.0, spitShots: 1, spitSpread: 0, spitChain: 1,
    dropWind: 1.06, dropChain: 1, recover: 1.4, yankWind: 1.2, reelT: 2.3, thornCrawl: 2, snipe: 0,
    lift: 0, webs: 0, deck: ["drop", "spit", "drop"], turn: ["drop", "drop", "spit"],
    up: [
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
      ".........."
    ],
    duel: [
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
    leg: 27, haul: 5.2, climb: 6.6, prowlSpeed: 6.5, rest: [1.1, 1.7],
    spitWind: 0.95, spitShots: 1, spitSpread: 0, spitChain: 1,
    dropWind: 0.96, dropChain: 1, recover: 1.3, yankWind: 1.1, reelT: 2.2, thornCrawl: 2.2, snipe: 0,
    lift: 6.1, webs: 0, deck: ["yank", "spit", "drop", "yank"], turn: ["yank", "drop", "yank", "spit"],
    up: [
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
      "...*......",
      "..........",
      ".........."
    ],
    duel: [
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
    leg: 31, haul: 5.4, climb: 7, prowlSpeed: 7.5, rest: [1.0, 1.5],
    spitWind: 0.9, spitShots: 1, spitSpread: 0, spitChain: 3,
    dropWind: 0.92, dropChain: 1, recover: 1.25, yankWind: 1.05, reelT: 2.0, thornCrawl: 2.6, snipe: 0,
    lift: 0, webs: 0, deck: ["spit", "drop", "yank", "spit"], turn: ["spit", "drop", "spit", "yank"],
    up: [
      "..........",
      "..........",
      "<.........",
      "....@.....",
      "..........",
      ".....#####",
      "..........",
      "<.........",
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
      ".........."
    ],
    duel: [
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
    leg: 31, haul: 5.6, climb: 7.2, prowlSpeed: 8, rest: [0.95, 1.4],
    spitWind: 0.92, spitShots: 3, spitSpread: 0.27, spitChain: 1,
    dropWind: 0.96, dropChain: 1, recover: 1.2, yankWind: 1.06, reelT: 1.9, thornCrawl: 2.6, snipe: 6,
    lift: 0, webs: 0, deck: ["spit", "yank", "drop", "spit"], turn: ["spit", "drop", "spit", "yank", "drop"],
    up: [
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
      "...]......",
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
      "....@.....",
      "..o.....o.",
      "..........",
      "#####.....",
      ".........)",
      "..........",
      "<.........",
      "..........",
      ".........)",
      "....######",
      "..........",
      ".........."
    ],
    duel: [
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
      "....[.....",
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
    leg: 35, haul: 5.8, climb: 7.4, prowlSpeed: 8.5, rest: [0.85, 1.3],
    spitWind: 0.88, spitShots: 3, spitSpread: 0.28, spitChain: 1,
    dropWind: 0.92, dropChain: 2, recover: 1.25, yankWind: 0.98, reelT: 1.8, thornCrawl: 2.8, snipe: 0,
    lift: 0, webs: 0, deck: ["drop", "spit", "drop", "yank"], turn: ["drop", "yank", "drop", "spit"],
    up: [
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
    duel: [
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
    leg: 41, haul: 6, climb: 7.8, prowlSpeed: 9, rest: [0.75, 1.15],
    spitWind: 0.8, spitShots: 3, spitSpread: 0.3, spitChain: 1,
    dropWind: 0.82, dropChain: 1, recover: 1.1, yankWind: 0.94, reelT: 1.7, thornCrawl: 3, snipe: 4.5,
    lift: 0, webs: 1, deck: ["weave", "spit", "weave", "yank"], turn: ["weave", "drop", "weave", "spit", "yank"],
    up: [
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
      "....[.....",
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
      "..o.oo.o..",
      "..........",
      "#####.....",
      "..........",
      ".........."
    ],
    duel: [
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
    leg: 48, haul: 6.4, climb: 8.4, prowlSpeed: 10, rest: [0.6, 0.95],
    spitWind: 0.74, spitShots: 3, spitSpread: 0.3, spitChain: 2,
    dropWind: 0.76, dropChain: 2, recover: 1.1, yankWind: 0.88, reelT: 1.6, thornCrawl: 3.4, snipe: 3.5,
    lift: 7.2, webs: 2, deck: ["drop", "spit", "weave", "yank"], turn: ["weave", "drop", "yank", "weave", "spit"],
    up: [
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
      "..........",
      "###....###",
      "..........",
      "..........",
      "<.........",
      "..........",
      "######....",
      "..........",
      "..........",
      "....*.....",
      "..........",
      "....######",
      "..........",
      ".........."
    ],
    duel: [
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
export const MOULTS = [2, 4, 6] as const;
export const instarAt = (floor: number): number => MOULTS.filter((f) => floor >= f).length;
export const STRANDS = [3, 4, 4, 5] as const;
export const PER_FLOOR = 3;
