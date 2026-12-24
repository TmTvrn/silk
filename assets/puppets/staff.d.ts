export { sheet, surfacesFor, build, setState, live, flex, states } from "./puppet.js";
import type { Object3D, Vector3 } from "three";
/** Closes its hands on one of the loads (`loads.js` has their names), or opens them for "none", without putting anything there. */
export function grip(root: Object3D, id: string): void;
/** How it holds one: how large, and where the middle of it is on the bone "load", turned by so much about z. */
export function holding(id: string): { size: number; at: Vector3; turn: number };
