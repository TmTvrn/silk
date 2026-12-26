/** What every one of the hotel's puppets needs of its joints: to have them back where they were made, and to look at you. */
import * as THREE from "three";
import type { Rgb } from "../../../engine/colour.ts";
import type { Bones } from "../../puppet/joints.ts";
import { bonesOf, brighten, joint } from "../../puppet/joints.ts";

/** The models are cut 100 to a unit of the shaft, and finish() makes 117.65 of them one of its own. */
export const LIFE = 1.1765;

const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();

interface Rest {
  readonly bone: THREE.Object3D;
  readonly p: THREE.Vector3;
  readonly q: THREE.Quaternion;
}

export class Doll {
  readonly root: THREE.Group;
  private readonly bones: Bones;
  private readonly rests: readonly Rest[];
  private readonly at = new Map<THREE.Object3D, Rest>();

  constructor(root: THREE.Group, size = 1) {
    this.root = root;
    this.bones = bonesOf(root);
    this.rests = Object.values(this.bones).filter((bone) => bone !== root).map((bone) => ({ bone, p: bone.position.clone(), q: bone.quaternion.clone() }));
    for (const r of this.rests) this.at.set(r.bone, r);
    root.scale.setScalar(LIFE * size);
  }
  /** One joint, by the name the model has for it. */
  part(name: string): THREE.Object3D {
    return joint(this.bones, name);
  }
  /** As many as there are of one thing, numbered from 0. */
  parts(name: string, n: number, after = ""): THREE.Object3D[] {
    return Array.from({ length: n }, (_, i) => this.part(`${name}${i}${after}`));
  }
  /** Everything back where it was made, so that whatever moves is added to that. */
  rest(): void {
    for (const { bone, p, q: turn } of this.rests) {
      bone.position.copy(p);
      bone.quaternion.copy(turn);
      bone.scale.setScalar(1);
    }
  }
  /** Eyes toward (x, y), seen from in the puppet and 1 long at the most, with the lids so far down. 0 is wide awake. */
  look(id: string, x: number, y: number, lids: number): void {
    const eye = this.part(`eye${id}`);
    const out = (this.at.get(eye) as Rest).q;
    // Across and up for this eye, which may not face you.
    const across = v.set(1, 0, 0).applyQuaternion(out).dot(e2.set(x, y, 0));
    const up = v.set(0, 1, 0).applyQuaternion(out).dot(e2);
    eye.quaternion.copy(out).multiply(q.setFromEuler(e.set(-up * 0.6, across * 0.75, 0)));
    const lid = this.bones[`lid${id}`];
    if (lid) lid.quaternion.copy(out).multiply(q.setFromEuler(e.set(-0.95 + 1.95 * lids, 0, 0)));
  }
}
const e2 = new THREE.Vector3();

/** Shut for a moment now and then, for somebody with this clock. */
export const blink = (clock: number, every = 3.7): number => Math.max(0, 1 - Math.abs((clock % every) - 0.09) / 0.09);

/** Brightened, but never past white: something that gives back more light than it gets turns magenta, and the glow spreads it. */
export function lighten(root: THREE.Object3D, k: number, sheen?: Rgb): void {
  brighten(root, k, undefined, sheen);
  const done = new Set<THREE.Material>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = (o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material;
    if (!(m instanceof THREE.MeshPhysicalMaterial) || done.has(m)) return;
    done.add(m);
    const was = m.onBeforeCompile;
    const key = m.customProgramCacheKey;
    m.onBeforeCompile = (s, r): void => {
      was.call(m, s, r);
      s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = min(diffuseColor.rgb, vec3(1.0));");
    };
    m.customProgramCacheKey = (): string => `${key.call(m)},white`;
    m.needsUpdate = true;
  });
}
