export { sheet, surfacesFor, build, flex, states } from "./puppet.js";
/** Folds across it, how wide each is when it is shut, how long a strap is, and how close the uprights stand when it is folded, in units of the shaft. */
export const CELLS: number;
export const WIDE: number;
export const STRAP: number;
export const SHUT: number;
/** What hangs on it, by floor: joints called `charm.` and this. */
export const HANGS: readonly string[];
