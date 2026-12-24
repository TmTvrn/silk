import type { Group } from "three";
import type { Surfaces } from "./materials.js";

/** `detail` is how finely she is turned, 1 for a close look. */
export function build(mats: Surfaces, detail?: number): Group;
