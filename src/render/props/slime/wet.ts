/** What slime is made of: a patch of it, and strings and drops. ShapeBatch draws them; the puppet has them in the round. */
import type { ShapeBatch } from "../../engine/shapeBatch.ts";

export type Wet = Pick<ShapeBatch, "slime" | "limb" | "ball">;
/** For when only what is round about it is wanted. */
export const DRY: Wet = { slime: () => undefined, limb: () => undefined, ball: () => undefined };
