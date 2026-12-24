/** They live on the far side of the shaft, in what light there is, and must never look as if they were in it with you. */
import * as THREE from "three";

/** What is left of their colours over there: less of all of them, and least of the warm ones. */
const DUSK = new THREE.Color(0.5, 0.56, 0.64);
const done = new WeakSet<THREE.Material>();

/** `k` is more for those who were dark to begin with. */
export function dim(root: THREE.Object3D, k = 1): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    // Their shadows would fall on one another across a gap that is not there.
    o.castShadow = o.receiveShadow = false;
    const m = (o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material;
    if (!(m instanceof THREE.MeshPhysicalMaterial) || done.has(m)) return;
    done.add(m);
    m.color.multiply(DUSK).multiplyScalar(k);
  });
}
