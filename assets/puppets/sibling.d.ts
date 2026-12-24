import type { Group } from "three";
import type { Surfaces } from "./puppet.js";
export { sheet, surfacesFor, build, setState, live, flex, states } from "./puppet.js";
/** `build` a little at a time: call next() until it is done. "full" is without the torn cocoon, and "gone" is nothing but. */
export function making(mats: Surfaces, detail: number, who: number | string, only?: "full" | "gone"): Generator<undefined, Group>;
/** Once welded: whole silk gives where it is pushed (`belly`, `tail`, `shove0L`…), and a torn one comes apart (`halfL`, `halfR`). */
export function soften(root: Group): Group;
