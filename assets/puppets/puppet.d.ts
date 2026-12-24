import type { Group, Material, Object3D } from "three";
import type { Paints } from "./surfaces.js";

/** What every puppet file here has, as far as the game is concerned. */
export type Surfaces = Record<string, Material>;
export type Bones = Record<string, Object3D>;
export const sheet: { sets: readonly string[] };
export function surfacesFor(paints: Paints): Surfaces | Promise<Surfaces>;
/** `detail` is how finely it is turned: 1 for a close look, 0.3 for one of a crowd. Its joints are in `userData.bones`. */
export function build(mats: Surfaces, detail?: number, who?: string | number): Group;
/** Only where it has moods or versions. */
export function setState(root: Object3D, state: string): void;
/** Only where something has to follow the joints every frame. */
export function live(root: Object3D, t: number): void;
export const states: readonly string[];
/** The joints that the bench swings: bone, axis, how far, how fast. */
export const flex: readonly (readonly [bone: string, axis: "x" | "y" | "z", by: number, speed: number, offset?: number])[];
