import type { Group, Vector3 } from "three";
import type { Surfaces } from "../materials.js";
import type { Want } from "./acting.js";

/** Puppet units to one of the game's. */
export const G: number;

interface Joints {
  hip: Vector3;
  knee: Vector3;
  ankle: Vector3;
  foot: Vector3;
}
export interface Body {
  readonly legs: { now?: Joints; cut?: { gone?: boolean } | null }[];
  readonly mouth: Vector3;
  readonly tip: Vector3;
  /** What holds everything she uses: her line, a sheet. It is out of sight until it is asked for. */
  readonly props: Group;
  /** The line she is modelled with, for the still pose. */
  readonly still: { visible: boolean };
  pose(sim: unknown, rig: unknown, how: { dt: number; line: boolean; thread?: boolean; cut?: boolean; act?: (want: Want) => void }): void;
  forget(): void;
  sever(i: number): void;
}
export function embody(root: Group, mats: Surfaces, how: {
  WEAVER: { MOUTH: number };
  gapeOf: unknown;
  home?: number;
  braced?: boolean;
  lift?: number;
  plies?: number;
}): Body;
