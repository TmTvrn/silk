/** A painted surface, before it is lit. It tiles top to bottom. */
export interface Relief {
  /** Height, albedo, warm light and coverage to a texel. */
  data: Uint8Array;
  cols: number;
  rows: number;
  /** What it is made of, at half the size: the eye is slower to colour than to light. See `pigments.ts`. */
  tone: Uint8Array;
  toneCols: number;
  toneRows: number;
  /** Size in world units. */
  width: number;
  height: number;
  /** Made from a picture of something real, so there is more in it than was ever drawn, and the light can look closer. */
  real?: boolean;
}
