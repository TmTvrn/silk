/**
 * What is in the air round the guests, and what shines on them, puppet or not:
 * a tell has to be seen from the other end of the shaft. Only those who have
 * something to show are here.
 */
import type { GuestKind, GuestOf } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Senses } from "../senses.ts";
import type { Drawing } from "./drawings.ts";
import type { GuestMind } from "./mind.ts";

const SHINES: { readonly [K in GuestKind]?: Drawing<K> } = {};

export function drawGuestShine<K extends GuestKind>(s: ShapeBatch, g: GuestOf<K>, m: GuestMind, now: Senses): void {
  (SHINES[g.kind as K] as Drawing<K> | undefined)?.(s, g, m, now);
}
