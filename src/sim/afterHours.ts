/**
 * The hotel for those who come back to it. It has turned over in its sleep: every
 * climb runs the other way round, on some of them the lift is awake as well, and
 * on each floor there is one more than there was, where two of the guests who
 * should never have been given rooms together have been. She has her legs back
 * too, and knows what you did to them.
 *
 * The marks are the ones in ascents.ts, and the same people are wrapped up on
 * the same floors: only not where you left them.
 */
import type { Ascent } from "./ascents.ts";
import type { FloorPlan } from "./floors.ts";

const OTHER_HAND: Readonly<Record<string, string>> = { "<": ">", ">": "<", "(": ")", ")": "(", "{": "}", "}": "{", "[": "]", "]": "[" };
const turned = (row: string): string => [...row].reverse().map((c) => OTHER_HAND[c] ?? c).join("");

/** The same climb in the glass. `lifts` is how fast the lift comes up it, if it did not before, and `moved` are those who are not on it any more. */
function mirrored(way: Ascent, moved: readonly number[], lifts = way.liftSpeed): Ascent {
  const map: string[] = [];
  let n = 0;
  // From the bottom up, as they are numbered.
  for (const row of [...way.map].reverse()) {
    const left = row.replace(/@/g, (mark) => (moved.includes(way.who[n++] ?? -1) ? "." : mark));
    // Outside there is only ever a wall on the one side.
    map.unshift(way.open ? left : turned(left));
  }
  return { ...way, map, liftSpeed: lifts, who: way.who.filter((id) => !moved.includes(id)) };
}

/** Pull the gate, and mind who you wake pulling it: they are on the wall you will want next.
    But they go when you go, and a gate you have let go of comes down on them. */
const LOBBY: Ascent = {
  who: [2], liftSpeed: 0,
  map: [
    "..........",
    "HHHHHHHHHH",
    "..........",
    "..........",
    "###....###",
    "..........",
    "..........",
    "..........",
    "......@...",
    "..........",
    "HHHHHHHHHH",
    "..........",
    "..........",
    "..........",
    ".........f",
    "..........",
    "..........",
    "..........",
    "###....###",
    "..........",
    "..........",
    "..........",
    "..........",
    "HHHHHHHHHH",
    "..........",
    "..........",
    "..........",
    "f.........",
    "..........",
    "..........",
    "..........",
    "HHHHHHHHHH",
    "..........",
    "..........",
    ".........."
  ]
};

/** He cuts the good sheets better than you can. Ring for him under one. */
const LINEN: Ascent = {
  who: [24], liftSpeed: 0,
  map: [
    "..........",
    "####...###",
    "..........",
    "..........",
    "wwwwwwwwww",
    "..........",
    "..........",
    "...B......",
    "..........",
    "..........",
    "###...####",
    "..........",
    "..........",
    "......e...",
    "..........",
    "..@.......",
    "..........",
    "..........",
    "wwwwwwwwww",
    "..........",
    "..........",
    "......B...",
    "..........",
    "..........",
    "..........",
    "#####...##",
    "..........",
    "..........",
    "..........",
    "...e......",
    "..........",
    "..........",
    "..........",
    "wwwwwwwwww",
    "..........",
    "..........",
    ".....B....",
    "..........",
    "..........",
    ".........."
  ]
};

/** Something on your line that won't let you hold, and something on the boil that won't let you stay.
   The one cannot abide the other: under the gate, hang and let the steam see to it. */
const KITCHENS: Ascent = {
  who: [25], liftSpeed: 0,
  map: [
    "..........",
    "###...####",
    "..........",
    "..........",
    "....s.....",
    "..........",
    ".....K....",
    "..........",
    "..........",
    "..........",
    "HHHHHHHHHH",
    "..........",
    "..........",
    "....@.....",
    "..........",
    "..........",
    "..........",
    "HHHHHHHHHH",
    "....K.....",
    "..........",
    "..s.......",
    "..........",
    "..........",
    "..........",
    "..........",
    "..........",
    "###....###",
    "..........",
    "..........",
    "..........",
    "......s...",
    "..........",
    "..........",
    "....K.....",
    "..........",
    "..........",
    ".........."
  ]
};

/** The door is on the third beat, and he is watching to see who moves on the first two.
   On the third he looks up at it, like everybody else. */
const BALLROOM: Ascent = {
  who: [11, 26], liftSpeed: 0,
  map: [
    "..........",
    "###....###",
    "..........",
    "..........",
    "....A.....",
    "..........",
    "..........",
    ".........M",
    "..........",
    "..........",
    "..........",
    "....@.....",
    "..........",
    "..........",
    "....A.....",
    "..........",
    "..........",
    "..........",
    "M.........",
    "..........",
    "......@...",
    "..........",
    "###....###",
    "..........",
    "..........",
    "..........",
    "..........",
    "....A.....",
    "..........",
    "..........",
    "..........",
    ".........M",
    "..........",
    "..........",
    ".........."
  ]
};

/** The windows are open, and it blows you to whichever wall he is dining on. */
const WINTER_GARDEN: Ascent = {
  who: [13, 14], liftSpeed: 0,
  map: [
    "..........",
    "####...###",
    "..........",
    "..........",
    "..........",
    ".........M",
    "~.........",
    "..........",
    "..........",
    "..........",
    "...####...",
    "..........",
    "..........",
    "..@.......",
    "..........",
    "..........",
    ".........~",
    "M.........",
    "..........",
    "HHHHHHHHHH",
    "..........",
    "..........",
    "###....###",
    "..........",
    "..........",
    "..........",
    "~.........",
    "....@.....",
    "..o....o..",
    "..........",
    "..........",
    ".........."
  ]
};

/** One of them is asleep, and one of them is a bell. */
const NURSERY: Ascent = {
  who: [17], liftSpeed: 0,
  map: [
    "..........",
    "####...###",
    "..........",
    "..........",
    "..........",
    "UUUUUUUUUU",
    "..........",
    "..........",
    "..z....z..",
    "..........",
    "....B.....",
    "..........",
    "..........",
    "....@.....",
    "..........",
    "..........",
    "###....###",
    "..........",
    "..........",
    "..........",
    "......z...",
    "..........",
    "..........",
    "UUUUUUUUUU",
    "..........",
    "..........",
    "..........",
    "...B......",
    "..........",
    "..........",
    ".......z..",
    "..........",
    "..........",
    ".........."
  ]
};

/** It weaves, she cuts. Let the Shears do the work: a tight line under the cloth brings her along it. */
const LOOM: Ascent = {
  who: [19, 20], liftSpeed: 0,
  map: [
    "..........",
    "###....###",
    "..........",
    "..........",
    "WWWWWWWWWW",
    "..........",
    "..........",
    "....s.....",
    "..........",
    ".........L",
    "..........",
    "..........",
    "..........",
    "....@.....",
    "..........",
    "..........",
    "WWWWWWWWWW",
    "..........",
    "..........",
    "...s......",
    "..........",
    "..........",
    "####...###",
    "..........",
    "......@...",
    "..........",
    "L.........",
    "..........",
    "..........",
    "..........",
    "WWWWWWWWWW",
    "..........",
    "..........",
    ".........."
  ]
};

/** Everyone who is still up has come to see you off. */
const ROOF: Ascent = {
  who: [22], liftSpeed: 0,
  map: [
    "..........",
    "HHHHHHHHHH",
    "..........",
    "..........",
    "f.........",
    "..........",
    "..........",
    "....A.....",
    "..........",
    "..........",
    "..........",
    "......B...",
    "..........",
    "..........",
    "##....####",
    "..........",
    "..........",
    ".........M",
    "..........",
    "..........",
    "....@.....",
    "..........",
    "..........",
    "wwwwwwwwww",
    "..........",
    "..........",
    "..........",
    "...e......",
    "..........",
    "..........",
    "....K.....",
    "..........",
    "..........",
    "..........",
    "####...###",
    "..........",
    "..........",
    "...s......",
    "..........",
    "..........",
    ".........."
  ]
};

/** By floor: the one more, how fast the lift comes up each of the others, and who moved out of those to be on it. */
interface Shift {
  extra?: Ascent;
  lifts?: readonly number[];
  /** What she does differently. */
  her?: Partial<FloorPlan>;
}
const SHIFTS: readonly Shift[] = [
  { extra: LOBBY, lifts: [3.6], her: { openingMoves: ["drop", "spit", "slack"], angryMoves: ["slack", "drop", "waltz", "spit"], spitChain: 2 } },
  { extra: LINEN, lifts: [3.6, 0], her: { openingMoves: ["slack", "yank", "spit", "drop"], angryMoves: ["embrace", "slack", "drop", "yank"], spitChain: 2 } },
  { extra: KITCHENS, lifts: [0, 4.6], her: { openingMoves: ["waltz", "yank", "spit", "drop"], angryMoves: ["yank", "slack", "waltz", "drop"], spitChain: 2 } },
  { extra: BALLROOM, lifts: [4, 0], her: { openingMoves: ["waltz", "embrace", "drop"], angryMoves: ["waltz", "slack", "waltz", "embrace", "drop"], dropChain: 2 } },
  { extra: WINTER_GARDEN, lifts: [0, 0], her: { angryMoves: ["embrace", "waltz", "weave", "slack", "drop"], dropChain: 2, spitChain: 2 } },
  { lifts: [0, 0] },
  { extra: NURSERY, lifts: [0, 0] },
  { extra: LOOM, lifts: [4.1, 0] },
  { extra: ROOF, lifts: [4.4, 0] }
];

/** The floor as it is after hours: its first two climbs turned round, and the new one between them, so that it still ends on what it ended on.
    Where there was a third, it has gone. They met there last time, and are not speaking. */
export function afterHours(plan: FloorPlan, floor: number): FloorPlan {
  const { extra, lifts = [], her = {} } = SHIFTS[floor] ?? {};
  const moved = extra?.who ?? [];
  const ascents = plan.ascents.slice(0, 2).map((way, i) => mirrored(way, moved, lifts[i]));
  if (extra) ascents.splice(floor === 0 ? 1 : ascents.length - 1, 0, extra);
  return { ...plan, ...her, ascents, duelMap: plan.duelMap.map(turned) };
}
