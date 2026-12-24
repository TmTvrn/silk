/** Beds that somebody has got up out of, coming apart down the shaft. A few are enough: one is long gone when the next comes. */
import * as THREE from "three";
import type { Bones } from "../../../../../assets/puppets/puppet.js";
import type { Half } from "../husks.ts";
import { HEART, HOOK, SIZE } from "./sizes.ts";

const MOST = 3;

interface Pair {
  root: THREE.Group;
  meshes: { mesh: THREE.Mesh; fresh: THREE.Material; old: THREE.Material }[];
  /** Whose it is just now. */
  of: readonly Half[] | null;
}
const heart = new THREE.Vector3();

export class HuskPuppets {
  private readonly pairs: Pair[];

  constructor(next: () => THREE.Group, world: THREE.Group, dull: (m: THREE.Material) => THREE.Material) {
    this.pairs = Array.from({ length: MOST }, () => {
      const root = next();
      const meshes: Pair["meshes"] = [];
      root.traverse((o) => {
        if (o instanceof THREE.SkinnedMesh) meshes.push({ mesh: o, fresh: o.material as THREE.Material, old: dull(o.material as THREE.Material) });
      });
      root.scale.setScalar(SIZE);
      root.visible = false;
      joint(root, "cord").visible = false;
      world.add(root);
      return { root, meshes, of: null };
    });
  }

  /** Puts both halves where the drawing would have them. `up` is how far the picture is from the game. */
  show(halves: readonly Half[], up: number): void {
    for (const pair of this.pairs) if (pair.of && !halves.includes(pair.of[0] as Half) && !halves.includes(pair.of[1] as Half)) this.free(pair);
    for (let i = 0; i < halves.length; i++) {
      const h = halves[i] as Half;
      if (h.modelled) continue;
      const other = halves[i + 1];
      const pair = this.pairs.find((p) => !p.of);
      if (h.age > 0.1 || !pair || !other || other.side === h.side) continue;
      pair.of = [h, other];
      h.modelled = other.modelled = true;
      for (const { fresh, mesh, old } of pair.meshes) mesh.material = h.dull ? old : fresh;
    }
    for (const pair of this.pairs) {
      const { of, root } = pair;
      root.visible = of !== null;
      if (!of) continue;
      const [a, b] = of as [Half, Half];
      root.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + up, 0);
      for (const h of of) this.lay(root, h, up, halves.includes(h));
    }
  }
  clear(): void {
    for (const pair of this.pairs) this.free(pair);
  }

  private lay(root: THREE.Group, h: Half, up: number, there: boolean): void {
    const bone = joint(root, h.side < 0 ? "halfL" : "halfR");
    bone.visible = there;
    // Over and over as it falls, and hollow side up as often as not.
    const tumble = 1 - Math.exp(-h.age * 1.5);
    bone.rotation.set(Math.sin(h.age * 3.4 + 0.6) * 0.5 * tumble, h.side * (0.25 + h.age * 1.1) * tumble, h.angle);
    heart.set(0, HEART, 0).applyEuler(bone.rotation);
    bone.position.set((h.x - root.position.x) / SIZE - heart.x, (h.y + up - root.position.y) / SIZE - heart.y - HOOK, 0);
  }
  private free(pair: Pair): void {
    pair.of = null;
    pair.root.visible = false;
  }
}
const joint = (root: THREE.Group, name: string): THREE.Object3D => (root.userData.bones as Bones)[name] as THREE.Object3D;
