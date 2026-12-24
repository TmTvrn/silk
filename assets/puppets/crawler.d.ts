import type { Object3D } from "three";

export { sheet, surfacesFor, build, setState, live, flex, states } from "./puppet.js";
/** How far it has curled up: 0 walks, 1 is a ball. Puts every joint back first, so whatever else moves is added after it. */
export function curl(root: Object3D, k: number): void;
