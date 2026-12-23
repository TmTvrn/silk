import type { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Watch } from "./watch.ts";

/**
 * Somebody, or some few, with a place of their own on the back wall. All of
 * them are measured from the ledge they live above: x as in the shaft, y up
 * from the ledge. None of them can be reached, and none of them can hurt you.
 */
export interface Tenant {
  update(w: Watch): void;
  draw(s: ShapeBatch, w: Watch): void;
}

/** A storey of wall, from one ledge to the next. */
export const STOREY_HEIGHT = 13;
/** Where the top of the ledge is, floor by floor. In the Loom it is a beam, and hangs lower. */
export const SHELVES = [0.95, 0.5, 0.6, 0.95, 0.3, 0.95, -1.15, 0.45] as const;
/** How far out from the middle they live. Past this is the near wall. */
export const NEAR_WALL = 9.6;
