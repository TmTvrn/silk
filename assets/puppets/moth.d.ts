import type { BufferGeometry, InstancedMesh, Object3D, Quaternion, Vector3 } from "three";
export { sheet, surfacesFor, build, setState, live, flex, states } from "./puppet.js";
/** Closes the wings: 0 spread, 1 folded over the body, and anywhere between. */
export function fold(root: Object3D, k: number): void;
/** One wing of a pair: its shape about its hinge, where that is on the body, where it bends, and how it is turned when it is closed. */
export interface Wing {
  g: BufferGeometry;
  hinge: Vector3;
  bend: Vector3;
  Q: Quaternion;
}
/** What building with `who` "far" leaves in `userData.flier`. */
export interface Flier {
  body: BufferGeometry;
  fore: Wing;
  hind: Wing;
}
/** Up to `most` of them in three meshes, with two of each wing to a moth. Each instance has a matrix, a color and `pose`: folded, tips, tail, feelers. */
export function fliers(flier: Flier, most: number): Record<"body" | "fore" | "hind", InstancedMesh>;
