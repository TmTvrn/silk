import type { Ink } from "./pad.ts";

/** The painted tiles, in world units. */
export const STOREY = 13;
export const TILE = STOREY * 3;
/** The back wall, and its middle. */
export const BACK_WIDTH = 28;
export const CX = BACK_WIDTH / 2;

/** What there is where there is nothing. */
export const DARK: Ink = { h: 0.06, a: 0.1, e: 0 };
