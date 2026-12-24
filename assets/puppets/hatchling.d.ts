export { sheet, surfacesFor, build, setState, live, flex, states } from "./puppet.js";
import type { Object3D } from "three";
/** How far it is curled up: 0 awake, 1 asleep. */
export function curl(root: Object3D, k: number): void;
