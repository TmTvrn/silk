/** What the tenants' puppets have in common: places in a model, hands that point, and things carried by a joint. */
import * as THREE from "three";
import type { Bones } from "../../props/puppet/joints.ts";
import { Arm, joint } from "../../props/puppet/joints.ts";

/** Pixels of the picture sheets to one unit of a model. */
export const UNIT = 117.65;
export const px = (v: number): number => v / UNIT;

const a = new THREE.Quaternion();
const b = new THREE.Quaternion();
const goal = new THREE.Vector3();
const m = new THREE.Matrix4();

/** A shoulder, an elbow and a hand, that can also be told which way to point. */
export class Reach {
  readonly hand: THREE.Object3D;
  /** Where the hand was made to be, in the space of what the arm hangs on. */
  readonly rest: THREE.Vector3;
  private readonly arm: Arm;
  private readonly upper: THREE.Object3D;
  private readonly lower: THREE.Object3D;

  constructor(bones: Bones, upper: string, lower: string, hand: string) {
    this.upper = joint(bones, upper);
    this.lower = joint(bones, lower);
    this.hand = joint(bones, hand);
    this.arm = new Arm(this.upper, this.lower, this.hand);
    this.rest = this.arm.rest;
  }

  /** `stretch` is for what is just out of reach: a puppet may, for as long as nobody measures it. */
  to(where: THREE.Vector3, pole: THREE.Vector3, stretch = 1): void {
    this.upper.scale.setScalar(stretch);
    goal.copy(where).sub(this.upper.position).divideScalar(stretch).add(this.upper.position);
    this.arm.reach(goal, pole);
  }
  /** Turns the hand so that what was made to point along `made` points along `way`. */
  point(made: THREE.Vector3, way: THREE.Vector3): void {
    a.copy(this.upper.quaternion).multiply(this.lower.quaternion).invert();
    this.hand.quaternion.copy(a).multiply(b.setFromUnitVectors(made, way));
  }
}

/** Where a joint is, in the space that `root` itself stands in. The answer is only good until the next question. */
export function placeOf(bone: THREE.Object3D, root: THREE.Object3D): THREE.Matrix4 {
  bone.updateMatrix();
  m.copy(bone.matrix);
  for (let o = bone; o !== root && o.parent; ) {
    o = o.parent;
    if (o.matrixAutoUpdate) o.updateMatrix();
    m.premultiply(o.matrix);
  }
  return m;
}
