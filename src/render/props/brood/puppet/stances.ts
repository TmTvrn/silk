/** The spiderling's moods as the model has them, taken down once so that one can be mixed into another. */
import * as THREE from "three";
import type { Bones } from "../../puppet/joints.ts";
import { joint } from "../../puppet/joints.ts";

const MOODS = ["wait", "hide", "beg", "pose", "tuck", "grip", "splay"] as const;
export type Mood = (typeof MOODS)[number];

/** Thigh, shin, foot and claw. */
export const PARTS = ["thigh", "shin", "foot", "claw"] as const;
/** The legs by the names the model has for them: 0 is nearest the tail, and 3 is in front. */
export const LEGS = ["0L", "1L", "2L", "3L", "0R", "1R", "2R", "3R"] as const;

/** How one joint stands. */
interface Joint {
  readonly p: THREE.Vector3;
  readonly q: THREE.Quaternion;
  /** How its parts are drawn out along themselves: a leg that comes toward you looks shorter. */
  readonly drawn: THREE.Matrix4 | null;
}
/** Four joints to a leg, in the order above. */
export type Stance = readonly (readonly Joint[])[];

/** What is stretched along with a joint. */
export const partsOf = (o: THREE.Object3D): THREE.Object3D[] => o.children.filter((c) => c instanceof THREE.Mesh && !c.matrixAutoUpdate);

export function takeDown(root: THREE.Group, setState: (root: THREE.Object3D, state: string) => void): Record<Mood, Stance> {
  const bones = root.userData.bones as Bones;
  const stance = (mood: Mood): Stance => {
    setState(root, mood);
    return LEGS.map((leg) => PARTS.map((part) => {
      const o = joint(bones, part + leg);
      return { p: o.position.clone(), q: o.quaternion.clone(), drawn: partsOf(o)[0]?.matrix.clone() ?? null };
    }));
  };
  const all = Object.fromEntries(MOODS.map((m) => [m, stance(m)])) as Record<Mood, Stance>;
  setState(root, "wait");
  return all;
}
