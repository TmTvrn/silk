import type { Point } from "../../shared/point.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Crew } from "./puppet/crew.ts";
import type { Watch } from "./watch.ts";

/**
 * Somebody, or some few, with a place of their own on the back wall. All of
 * them are measured from the ledge they live above: x as in the shaft, y up
 * from the ledge. None of them can be reached, and none of them can hurt you.
 */
export interface Tenant {
  update(w: Watch): void;
  draw(s: ShapeBatch, w: Watch): void;
  /** Has those of them who are modelled stand where they are. Whoever has no such thing is always drawn. */
  pose?(crew: Crew, w: Watch): void;
  /** What is drawn of them even so: behind the models, and in front. */
  drawUnder?(s: ShapeBatch, w: Watch): void;
  drawOver?(s: ShapeBatch, w: Watch): void;
  /** Their face, while they are greeting you. It would be rude not to answer. */
  greeting?(): Point | null;
}

/** A storey of wall, from one ledge to the next. */
export const STOREY_HEIGHT = 13;
/** Where the top of the ledge is, floor by floor. In the Loom it is a beam, and hangs lower. */
export const SHELVES = [0.95, 0.5, 0.6, 0.95, 0.3, 0.95, 0.95, -1.15, 0.45] as const;
/** How far out from the middle they live. Past this is the near wall. */
export const NEAR_WALL = 9.6;
