/** One leg of a spiderling: mixed from the model's moods, aimed at a place, or swung. */
import * as THREE from "three";
import type { Bones } from "../../puppet/joints.ts";
import { joint } from "../../puppet/joints.ts";
import type { Mood, Stance } from "./stances.ts";
import { LEGS, PARTS, partsOf } from "./stances.ts";

type Three<T> = readonly [T, T, T];

const FORWARD = new THREE.Vector3(0, 0, 1);
const AS_BUILT = new THREE.Matrix4();
const a = new THREE.Quaternion();
const b = new THREE.Quaternion();
const c = new THREE.Quaternion();
const d = new THREE.Vector3();

export class Leg {
  /** -1 on the left of the picture; 0 nearest the tail and 3 in front; and which one the drawing calls it. */
  readonly side: number;
  readonly pair: number;
  readonly drawnAs: number;
  private readonly n: number;
  private readonly body: THREE.Object3D;
  /** Undoes the turn of the body. */
  private readonly unturned: THREE.Quaternion;
  private readonly stances: Record<Mood, Stance>;
  private readonly joints: readonly [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D];
  private readonly parts: readonly (readonly THREE.Object3D[])[];
  /** Which way it goes from joint to joint as built, and how far. */
  private readonly ways: Three<THREE.Vector3>;
  private readonly lengths: Three<number>;

  constructor(n: number, bones: Bones, built: readonly THREE.Vector3[], stances: Record<Mood, Stance>) {
    const name = LEGS[n] as (typeof LEGS)[number];
    this.n = n;
    this.pair = Number(name[0]);
    this.side = name[1] === "L" ? -1 : 1;
    this.drawnAs = 3 - this.pair + (this.side < 0 ? 0 : 4);
    this.body = joint(bones, "body");
    this.unturned = this.body.quaternion.clone().invert();
    this.stances = stances;
    const [thigh, shin, foot, claw] = PARTS;
    this.joints = [joint(bones, thigh + name), joint(bones, shin + name), joint(bones, foot + name), joint(bones, claw + name)];
    this.parts = this.joints.map(partsOf);
    const way = (i: number): THREE.Vector3 => (built[i + 1] as THREE.Vector3).clone().sub(built[i] as THREE.Vector3);
    this.lengths = [way(0).length(), way(1).length(), way(2).length()];
    this.ways = [way(0).normalize(), way(1).normalize(), way(2).normalize()];
  }

  /** `k` of the way from how it is to how it is in that mood. */
  like(mood: Mood, k: number): void {
    if (k < 0.01) return;
    this.joints.forEach((o, i) => {
      const to = this.stances[mood][this.n]?.[i];
      if (!to) return;
      o.position.lerp(to.p, k);
      o.quaternion.slerp(to.q, k);
      if (to.drawn) this.stretch(i, to.drawn, k);
    });
  }

  /** `k` of the way toward a knee and a foot, in the model's units across and up from its middle, bent toward you for whatever length is over. */
  toward(ku: number, kv: number, fu: number, fv: number, k: number): void {
    const [thigh, shin, foot, claw] = this.joints;
    const [l0, l1, l2] = this.lengths;
    const [w0, w1, w2] = this.ways;
    // Its hip does not move, but the body that is on is tilted.
    d.copy(thigh.position).applyQuaternion(this.body.quaternion).add(this.body.position);
    lean(ku - d.x, kv - d.y, l0);
    a.setFromUnitVectors(w0, d);
    lean(fu - ku, fv - kv, l1 + l2);
    b.setFromUnitVectors(w1, d);
    thigh.quaternion.slerp(c.copy(this.unturned).multiply(a), k);
    shin.quaternion.slerp(c.copy(a).invert().multiply(b), k);
    a.setFromUnitVectors(w2, d);
    foot.quaternion.slerp(c.copy(b).invert().multiply(a), k);
    shin.position.lerp(d.copy(w0).multiplyScalar(l0), k);
    foot.position.lerp(d.copy(w1).multiplyScalar(l1), k);
    claw.position.lerp(d.copy(w2).multiplyScalar(l2), k);
    for (let i = 0; i < 3; i++) this.stretch(i, AS_BUILT, k);
  }

  /** Turns it from the hip and from the knee, in the plane of the picture. */
  swing(hip: number, knee: number): void {
    const [thigh, shin] = this.joints;
    d.copy(FORWARD).applyQuaternion(this.unturned);
    thigh.quaternion.premultiply(a.setFromAxisAngle(d, hip));
    d.copy(FORWARD).applyQuaternion(a.copy(this.body.quaternion).multiply(thigh.quaternion).invert());
    shin.quaternion.premultiply(a.setFromAxisAngle(d, knee));
  }

  private stretch(i: number, to: THREE.Matrix4, k: number): void {
    for (const part of this.parts[i] ?? []) {
      const e = part.matrix.elements;
      for (let j = 0; j < 16; j++) e[j] = (e[j] as number) + ((to.elements[j] as number) - (e[j] as number)) * k;
      part.matrixWorldNeedsUpdate = true;
    }
  }
}

/** Which way something of this length goes that has so far to go across and up. In `d`. */
function lean(x: number, y: number, length: number): void {
  d.set(x, y, Math.sqrt(Math.max(1e-4, length * length - x * x - y * y))).normalize();
}
