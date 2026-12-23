/** A painted surface, before it is lit: height, albedo, warm light and coverage to a texel. It tiles top to bottom. */
export interface Relief {
  data: Uint8Array;
  cols: number;
  rows: number;
  /** Size in world units. */
  width: number;
  height: number;
}
