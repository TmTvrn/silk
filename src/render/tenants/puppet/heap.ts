/** A clutch of eggs as a model: next year's staff, and the nine who could not wait. */
import * as THREE from "three";
import type { Bones } from "../../props/puppet/joints.ts";
import { bonesOf, joint } from "../../props/puppet/joints.ts";
import type { Clutch } from "../staff/clutch.ts";
import type { Watch } from "../watch.ts";
import { UNIT } from "./joints.ts";

/** Pixels of the model across, and to its foot from its middle; and how much wider it is than where it was painted, to cover that. */
const WIDE = 780;
const FOOT = 305;
const COVERS = 1.18;
const EGGS = 19;
const TINIES = 9;

/** One of the nine: where it sits, and which way it bolts. */
interface Seat {
  joint: THREE.Object3D;
  at: THREE.Vector3;
  way: THREE.Vector3;
}

export class Heap {
  readonly root: THREE.Group;
  private readonly eggs: readonly { joint: THREE.Object3D; at: THREE.Vector3 }[];
  private readonly tinies: readonly Seat[];

  constructor(root: THREE.Group) {
    this.root = root;
    const bones: Bones = bonesOf(root);
    this.eggs = Array.from({ length: EGGS }, (_, i) => {
      const egg = joint(bones, `egg${i}`);
      return { joint: egg, at: egg.position.clone() };
    });
    this.tinies = Array.from({ length: TINIES }, (_, i) => {
      const tiny = joint(bones, `tiny${i}`);
      const at = tiny.position.clone();
      return { joint: tiny, at, way: new THREE.Vector3(at.x, at.y, 0).normalize() };
    });
  }

  pose(c: Clutch, w: Watch, up: number, z: number): void {
    const { root } = this;
    const { r, x, y } = c.at;
    const s = (2 * r * COVERS * UNIT) / WIDE;
    root.scale.setScalar(s);
    root.position.set(x, up + (c.rests ? y - r * 0.8 + (FOOT * s) / UNIT : y), z);
    // No two of them were laid alike.
    root.rotation.set(0, Math.sin(x * 5.1 + y) * 0.45, c.rests ? 0 : Math.sin(x * 2.7 + y * 3) * 0.5);
    this.eggs.forEach((egg, i) => {
      const { breath, stir } = c.life(i, w);
      // It turns over, and settles.
      egg.joint.position.copy(egg.at);
      egg.joint.position.x += Math.sin(w.time * 17 + i) * 0.045 * stir;
      egg.joint.rotation.set(0.5 * stir * Math.sin(w.time * 2.3 + i), 0.4 * stir, 0.35 * stir * Math.sin(w.time * 3.1 + i * 2));
      egg.joint.scale.setScalar(1 + 0.035 * breath + 0.05 * stir);
    });
    this.tinies.forEach(({ at, joint: tiny, way }, i) => {
      const { far, kick, wander } = c.bolt(i);
      tiny.position.copy(at).addScaledVector(way, far / s);
      tiny.position.x -= (way.y * wander) / s;
      tiny.position.y += (way.x * wander) / s;
      tiny.rotation.z = kick;
    });
  }
}
