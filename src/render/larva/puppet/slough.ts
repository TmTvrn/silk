/** The skin it has just come out of, as a thing by itself: it slides off down the new one, slit from end to end, and falls. */
import * as THREE from "three";
import type { Supple } from "../../../../assets/puppets/silkworm.js";
import { ease, lerp } from "../../../shared/math.ts";
import type { Point } from "../../../shared/point.ts";
import { DROPS, OPENS, RADII, SEGMENTS } from "../anatomy.ts";
import type { Husk } from "../husk.ts";
import type { LarvaRig } from "../larvaRig.ts";
import { Chain } from "./chain.ts";

const FLAT = new Float64Array(9);
/** How far apart its beads are, once there is nobody to stretch it. */
const GAP = 0.24;

export class Slough {
  readonly root = new THREE.Group();
  private readonly chain: Chain;
  private readonly material: THREE.MeshStandardMaterial;
  /** Where it is, bead by bead. */
  readonly points: readonly Point[] = Array.from({ length: SEGMENTS }, () => ({ x: 0, y: 0 }));

  /** Cut to the measure of whoever is about to leave it. */
  constructor({ bind, measure, skin }: Supple, material: THREE.MeshStandardMaterial) {
    const joints = bind.map((m) => {
      const joint = new THREE.Bone();
      joint.matrixAutoUpdate = false;
      joint.matrix.copy(m);
      this.root.add(joint);
      return joint;
    });
    this.material = material;
    this.chain = new Chain(joints, bind, measure);
    const mesh = new THREE.SkinnedMesh(skin.geometry, material);
    mesh.bind(new THREE.Skeleton(joints, bind.map((m) => m.clone().invert())), new THREE.Matrix4());
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  pose({ segments }: LarvaRig, husk: Husk, shed: number): void {
    const loose = ease((shed - OPENS) / 0.12);
    const k = (shed - OPENS) / (DROPS - OPENS);
    // It is a stocking: it comes off the way the leg goes, however that is bent. Then it goes its own way.
    const free = ease((k - 0.72) / 0.28);
    const slide = 1.75 * ease(k) + 0.16 * Math.sin(k * Math.PI * 6) * k;
    this.points.forEach((p, i) => {
      const own = husk.points[i] as Point;
      if (free < 1) along(segments, i * GAP + Math.max(0, slide), p);
      p.x = lerp(p.x, own.x, free);
      p.y = lerp(p.y, own.y, free);
    });
    this.chain.lay(this.points, (i) => (RADII[i] as number) * husk.fat * (1.08 + 0.1 * loose), 0.22, FLAT);
    (this.material.userData.slit as { value: number }).value = 0.25 + 0.75 * loose;
    this.material.opacity = 0.86 * husk.left(shed);
  }
  /** Off it, and falling: there is nobody in it any more. */
  static fallen(shed: number): boolean {
    return shed >= DROPS;
  }
}

/** So far down the rope, and straight on from its end. */
function along(rope: readonly Point[], far: number, to: Point): void {
  let left = far;
  for (let i = 1; i < rope.length; i++) {
    const a = rope[i - 1] as Point;
    const b = rope[i] as Point;
    const d = Math.max(1e-4, Math.hypot(b.x - a.x, b.y - a.y));
    if (left <= d || i === rope.length - 1) {
      to.x = a.x + ((b.x - a.x) * left) / d;
      to.y = a.y + ((b.y - a.y) * left) / d;
      return;
    }
    left -= d;
  }
}
