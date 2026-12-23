import { decorOf } from "../hotel/floors/index.ts";
import { TILE } from "../hotel/paint/sizes.ts";
import { STOREY_HEIGHT } from "./tenant.ts";

/** Somewhere to live, measured as a tenant measures: from the middle of the shaft, and up from its own ledge. */
export interface Place {
  x: number;
  y: number;
  /** Half as wide as it is. */
  r: number;
}

/** The painted holes, or corners full of eggs, on one storey of a floor. */
export function placesOn(floor: number, storey: number, kind: "hole" | "clutch"): Place[] {
  const low = (((storey % 3) + 3) % 3) * STOREY_HEIGHT;
  return decorOf(floor).homes.flatMap((home) => {
    const y = TILE - home.y - low;
    return home.kind === kind && y >= 0 && y < STOREY_HEIGHT ? [{ x: home.x - 14, y, r: home.r }] : [];
  });
}
