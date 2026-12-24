import type { Color, MeshStandardMaterial, SkinnedMesh, Bone, Matrix4, Vector3 } from "three";

export { sheet, surfacesFor, build, setState, live, flex, states } from "./puppet.js";
/** How far to either side there is a wall for it to go flat against, in the game's own large units. */
export const wall: { value: number };
/** The skin it leaves behind, slit down the front as far as `userData.slit.value` says, 0 to 1. */
export function slough(): MeshStandardMaterial;

/** How it was made, in its own units: the seams between its rings from the neck down, its head, and which way each foot points. */
export interface Measure {
  seams: readonly { at: Vector3; r: number }[];
  head: { at: Vector3; r: number };
  feet: Readonly<Record<string, Vector3>>;
  foot: number;
}
/** What the game's one has in its `userData`, when it is built `supple`: one soft skin over nine joints, one to a seam. */
export interface Supple {
  measure: Measure;
  nodes: Bone[];
  /** Where those were when it was made. */
  bind: Matrix4[];
  skin: SkinnedMesh;
}
/** In the `userData.mood` of the body's surface: a color over all of its wool, and a light of its own. */
export interface Mood {
  uTint: { value: Color };
  uShine: { value: Color };
}
