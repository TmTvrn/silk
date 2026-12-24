export { sheet, surfacesFor, build, setState, live, flex, states } from "./puppet.js";
import type { Object3D } from "three";
/** Moves the lever, from 0 (pushed away) to 1 (pulled in to him). His arm follows. */
export function setLever(root: Object3D, v: number): void;
