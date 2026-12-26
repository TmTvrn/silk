/** Brings the maps in ascents.ts and floors.ts into being, a row at a time, as they come within reach. */
import { clamp } from "../shared/math.ts";
import { COLUMNS, ROW_HEIGHT, columnX } from "./floors.ts";
import { placeGuest } from "./guests/guests.ts";
import type { Sim } from "./sim.ts";
import { ARENA, BARRIER, BROOD, LANTERN, SHAFT } from "./tuning.ts";
import type { Barrier, Dir } from "./types.ts";

/** Lays every row that is now below the edge. A looped map starts again when it runs out. */
export function layRows(sim: Sim, rows: readonly string[], base: number, loop: boolean): void {
  const { shaft } = sim;
  while (loop || shaft.nextRow < rows.length) {
    const y = base + shaft.nextRow * ROW_HEIGHT;
    if (y > SHAFT.SPAWN_Y) return;
    placeRow(sim, rows, shaft.nextRow % rows.length, y);
    shaft.nextRow++;
  }
}

/** `up` counts from the bottom of the map, which is written top row first. */
function placeRow(sim: Sim, rows: readonly string[], up: number, y: number): void {
  const row = rows[rows.length - 1 - up] as string;
  for (let c = 0; c < COLUMNS; c++) {
    const id = sim.newId();
    const mark = row[c];
    const x = columnX(c);
    switch (mark) {
      case "#":
      case "=": {
        const from = c;
        while (row[c + 1] === mark) c++;
        sim.barriers.push(barrier(id, mark === "=" ? "slide" : "beam", from, c, y));
        break;
      }
      case "<":
      case ">":
        sim.thorns.push({ id, side: mark === "<" ? -1 : 1, y, age: 0 });
        break;
      case "(":
      case ")": {
        const side: Dir = mark === "(" ? -1 : 1;
        sim.patches.push({ id, x: side * ARENA.HALF_WIDTH, y, side, age: 0 });
        break;
      }
      case "{":
      case "}":
        sim.shaft.loaded.push({ y, dir: mark === "}" ? 1 : -1 });
        break;
      case "o":
        sim.brood.push({ id, x: clamp(x, -BROOD.X_LIMIT, BROOD.X_LIMIT), y, age: 0, sway: sim.rng.range(0, 6.28) });
        break;
      case "@": {
        // Counted from the bottom, so that everyone keeps their number.
        const below = rows.slice(rows.length - up).join("").split("@").length - 1;
        const who = sim.way.who[below];
        if (who === undefined) break;
        sim.cocoons.push({ id: who, x: clamp(x, -8, 8), y, open: sim.alreadyFreed.has(who) || sim.freed.includes(who) });
        break;
      }
      case "*":
      case "[":
      case "]":
        placeLantern(sim, id, clamp(x, -LANTERN.X_LIMIT, LANTERN.X_LIMIT), y, mark === "[" ? -1 : mark === "]" ? 1 : 0);
        break;
      default:
        c = placeGuest(sim, id, row, c, y);
    }
  }
}

function barrier(id: number, kind: Barrier["kind"], from: number, to: number, y: number): Barrier {
  const x0 = from === 0 ? -ARENA.HALF_WIDTH : columnX(from) - 1;
  const x1 = to === COLUMNS - 1 ? ARENA.HALF_WIDTH : columnX(to) + 1;
  // A slide starts out where it is drawn.
  const room = ARENA.HALF_WIDTH - (x1 - x0) / 2;
  const age = kind === "slide" ? Math.asin(clamp((x0 + x1) / 2 / room, -1, 1)) / BARRIER.SLIDE_RATE : 0;
  return { id, kind, age, x0, x1, y };
}

/** On a climb they hang where they are drawn. In a duel they fly up from below, one at a time. */
function placeLantern(sim: Sim, id: number, x: number, y: number, armour: Dir): void {
  const roosting = sim.phase !== "duel";
  if (!roosting && sim.lanterns.length > 0) return;
  sim.lanterns.push({
    id, x, y: roosting ? y : -19, vy: roosting ? 0 : LANTERN.RISE_SPEED,
    hover: sim.rng.range(LANTERN.HOVER[0], LANTERN.HOVER[1]), armour,
    age: 0, sway: sim.rng.range(0, 6.28), shyTime: 0, roosting
  });
}
