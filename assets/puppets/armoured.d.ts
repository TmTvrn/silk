import type { Object3D, Vector3 } from "three";

export { sheet, surfacesFor, build, setState, live, flex, states } from "./puppet.js";
/** Gives one copy a flame of its own: how well it burns, 1 being well, and where in the lantern it is. */
export function kindle(root: Object3D): { lit: { value: number }; flame: { value: Vector3 } };
