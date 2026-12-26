/**
 * The hotel for those who come back to it. It has turned over in its sleep: every
 * climb runs the other way round, on some of them the lift is awake as well, and
 * on each floor there is one more than there was, where two of the guests who
 * should never have been given rooms together have been. She has her legs back
 * too, and knows what you did to them.
 *
 * The extra climb is at the foot of each floor's own file. The same people are
 * wrapped up on the same floors: only not where you left them.
 */
import type { Ascent } from "./marks.ts";
import type { FloorPlan } from "../floors.ts";
import { BALLROOM_LATE } from "./ballroom.ts";
import { KITCHENS_LATE } from "./kitchens.ts";
import { LINEN_LATE } from "./linen.ts";
import { LOBBY_LATE } from "./lobby.ts";
import { LOOM_LATE } from "./loom.ts";
import { NURSERY_LATE } from "./nursery.ts";
import { ROOF_LATE } from "./roof.ts";
import { WINTER_GARDEN_LATE } from "./winterGarden.ts";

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

/** By floor: the one more, how fast the lift comes up each of the others, and who moved out of those to be on it. */
interface Shift {
  extra?: Ascent;
  lifts?: readonly number[];
  /** What she does differently. */
  her?: Partial<FloorPlan>;
}
const SHIFTS: readonly Shift[] = [
  { extra: LOBBY_LATE, lifts: [3.6], her: { openingMoves: ["drop", "spit", "slack"], angryMoves: ["slack", "drop", "waltz", "spit"], spitChain: 2 } },
  { extra: LINEN_LATE, lifts: [3.6, 0], her: { openingMoves: ["slack", "yank", "spit", "drop"], angryMoves: ["embrace", "slack", "drop", "yank"], spitChain: 2 } },
  { extra: KITCHENS_LATE, lifts: [0, 4.6], her: { openingMoves: ["waltz", "yank", "spit", "drop"], angryMoves: ["yank", "slack", "waltz", "drop"], spitChain: 2 } },
  { extra: BALLROOM_LATE, lifts: [4, 0], her: { openingMoves: ["waltz", "embrace", "drop"], angryMoves: ["waltz", "slack", "waltz", "embrace", "drop"], dropChain: 2 } },
  { extra: WINTER_GARDEN_LATE, lifts: [0, 0], her: { angryMoves: ["embrace", "waltz", "weave", "slack", "drop"], dropChain: 2, spitChain: 2 } },
  { lifts: [0, 0] },
  { extra: NURSERY_LATE, lifts: [0, 0] },
  { extra: LOOM_LATE, lifts: [4.1, 0] },
  { extra: ROOF_LATE, lifts: [4.4, 0] }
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
