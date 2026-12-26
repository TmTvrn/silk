/** Small things done to a puppet's joints. */
import * as THREE from "three";
import type { Rgb } from "../../engine/colour.ts";

export type Bones = Record<string, THREE.Object3D>;

export const bonesOf = (root: THREE.Object3D): Bones => root.userData.bones as Bones;
export function joint(bones: Bones, name: string): THREE.Object3D {
  const b = bones[name];
  if (!b) throw new Error(`There is no joint called ${name}.`);
  return b;
}

/** Lighter than it was painted, so that it stands out from a dark wall. `sheen` is a little light of its own. What it is made of is shared by all its copies. */
export function brighten(root: THREE.Object3D, k: number, only?: string, sheen?: Rgb): void {
  const done = new Set<THREE.Material>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = (o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material;
    if (!(m instanceof THREE.MeshPhysicalMaterial) || !m.map || done.has(m) || (only && m.name !== only)) return;
    done.add(m);
    m.color.multiplyScalar(k);
    if (k > 1) noWhiterThanWhite(m);
    if (sheen) m.emissive.setRGB(...sheen);
  });
}

/** Paint that throws back more light than falls on it comes out green and pink where it shines, so nothing is let. */
function noWhiterThanWhite(m: THREE.Material): void {
  if (m.userData["capped"]) return;
  m.userData["capped"] = true;
  const was = m.onBeforeCompile;
  const key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r): void => {
    was.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = min(diffuseColor.rgb, vec3(1.0));");
  };
  m.customProgramCacheKey = (): string => `${key.call(m)},white`;
  m.needsUpdate = true;
}

/** One of a crowd throws no shadow on itself: nobody can see it at that size, and it would be drawn twice for it. */
export function unshadowed(root: THREE.Object3D): void {
  root.traverse((o) => {
    o.castShadow = false;
  });
}

const u = new THREE.Vector3();
const v = new THREE.Vector3();
const w = new THREE.Vector3();
const q = new THREE.Quaternion();
const p = new THREE.Quaternion();

/** An arm of two bones, as it was built: a shoulder, an elbow and a wrist. */
export class Arm {
  /** Where the hand is when nobody has moved it. */
  readonly rest: THREE.Vector3;
  private readonly upper: THREE.Object3D;
  private readonly lower: THREE.Object3D;
  private readonly d0: THREE.Vector3;
  private readonly d1: THREE.Vector3;
  private readonly l0: number;
  private readonly l1: number;

  constructor(upper: THREE.Object3D, lower: THREE.Object3D, hand: THREE.Object3D) {
    this.upper = upper;
    this.lower = lower;
    this.d0 = lower.position.clone();
    this.d1 = hand.position.clone();
    this.l0 = this.d0.length();
    this.l1 = this.d1.length();
    this.rest = upper.position.clone().add(this.d0).add(this.d1);
    this.d0.normalize();
    this.d1.normalize();
  }

  /** Puts the hand at `to`, or as near as it goes, with the elbow out toward `pole`. Both are in the space of what the arm hangs on. */
  reach(to: THREE.Vector3, pole: THREE.Vector3): void {
    const { d0, d1, l0, l1, lower, upper } = this;
    u.copy(to).sub(upper.position);
    const d = Math.min(Math.max(u.length(), Math.abs(l0 - l1) * 1.02), (l0 + l1) * 0.999);
    u.normalize();
    // How far along the elbow is, and how far out.
    const along = (d * d + l0 * l0 - l1 * l1) / (2 * d);
    const out = Math.sqrt(Math.max(0, l0 * l0 - along * along));
    v.copy(pole).addScaledVector(u, -pole.dot(u)).normalize();
    w.copy(u).multiplyScalar(along).addScaledVector(v, out);
    v.copy(u).multiplyScalar(d).sub(w).normalize();
    w.normalize();
    q.setFromUnitVectors(d0, w);
    p.setFromUnitVectors(d1, v);
    upper.quaternion.copy(q);
    lower.quaternion.copy(q.invert()).multiply(p);
  }
}
