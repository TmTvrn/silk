/** Something in the arms of one of the staff. */
import * as THREE from "three";
import { placeOf } from "./joints.ts";

const ONE = new THREE.Vector3(1, 1, 1);

export class Hauled {
  readonly root: THREE.Group;
  /** Where it goes in whatever holds it. */
  private readonly held: THREE.Matrix4;

  constructor(root: THREE.Group, { at, size, turn }: { at: THREE.Vector3; size: number; turn: number }) {
    this.root = root;
    root.matrixAutoUpdate = false;
    this.held = new THREE.Matrix4().makeRotationZ(turn).scale(ONE.clone().multiplyScalar(size)).setPosition(at);
  }
  /** `by` is a joint of `who`, who stands on the same ground. */
  hang(by: THREE.Object3D, who: THREE.Object3D): void {
    who.updateMatrix();
    this.root.matrix.copy(placeOf(by, who)).multiply(this.held);
    this.root.matrixWorldNeedsUpdate = true;
  }
}
