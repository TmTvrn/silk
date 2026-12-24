import type { Point } from "../../../shared/point.ts";
import type { Pair } from "../anatomy.ts";

/** Where the puppet has come to, for whatever is still drawn on her: the game's own units throughout. */
export interface Figure {
  /** Where your line comes out of her, and hers goes in. */
  readonly mouth: Point;
  readonly tip: Point;
  /** The middle of her face. */
  readonly face: Point;
  readonly limbs: readonly Limb[];
}
export interface Limb {
  hip: Pair;
  knee: Pair;
  ankle: Pair;
  foot: Pair;
}
