export { sheet, surfacesFor, build, setState, live, flex, states } from "./puppet.js";
import type { Object3D } from "three";
/** His wings: `open` 0 put away to 1 spread, `beat` -1 to 1 through one stroke. Only if he was built with them (`who` "winged"). */
export function fly(root: Object3D, open: number, beat?: number): void;
