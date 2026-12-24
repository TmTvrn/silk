/**
 * Puppets are modelled in a hundred pieces, a few to every joint, and the card
 * would rather have few and large. This welds everything of one material into
 * one skinned piece that still follows every joint, and lets a crowd share it.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Joints that are put away take what hangs on them along. Skinning knows nothing of that by itself. */
class Joints extends THREE.Skeleton {
  override update(): void {
    this.bones.forEach((bone, i) => {
      const to = i * 16;
      if (shown(bone)) bone.matrixWorld.toArray(this.boneMatrices as Float32Array, to);
      else (this.boneMatrices as Float32Array).fill(0, to, to + 16);
    });
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}
/** As far up as the puppet itself: whether that shows is asked before it gets here. */
const shown = (bone: THREE.Object3D): boolean => {
  for (let o: THREE.Object3D | null = bone; o && !o.userData.welded; o = o.parent) if (!o.visible) return false;
  return true;
};
const jointed = (bones: THREE.Object3D[]): Joints => new Joints(bones as THREE.Bone[], bones.map(() => new THREE.Matrix4()));

/**
 * Welds a puppet, and returns it. `loose` names the meshes to leave alone:
 * whatever changes its own shape. Joints, states and `userData` work as before.
 */
export function weld(root: THREE.Group, loose: (mesh: THREE.Mesh) => boolean = () => false): THREE.Group {
  root.updateMatrixWorld(true);
  const upright = Math.sign(root.matrixWorld.determinant());
  const bones: THREE.Object3D[] = [];
  const heaps = new Map<string, { material: THREE.Material; parts: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.SkinnedMesh || Array.isArray(o.material) || loose(o)) return;
    const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    const g = mesh.geometry.index ? mesh.geometry.clone() : flatIndexed(mesh.geometry.clone());
    // A mesh that is moved by itself, or put away by itself, stays a joint; the rest are baked into what they hang on.
    const own = !mesh.matrixAutoUpdate || !mesh.visible || mesh.children.length > 0 || mesh.userData.joint === true;
    const bone = own ? mesh : (mesh.parent as THREE.Object3D);
    if (!own) g.applyMatrix4(mesh.matrix);
    if (Math.sign(bone.matrixWorld.determinant()) !== upright) turnOver(g);
    let at = bones.indexOf(bone);
    if (at < 0) at = bones.push(bone) - 1;
    const n = g.getAttribute("position").count;
    const [index, weight] = [new Uint16Array(n * 4), new Uint8Array(n * 4)];
    for (let i = 0; i < n; i++) {
      index[i * 4] = at;
      weight[i * 4] = 255;
    }
    g.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4, true));
    g.morphAttributes = {};
    const kind = `${mesh.material.uuid}|${Object.keys(g.attributes).sort().join()}|${mesh.castShadow}|${mesh.renderOrder}`;
    const heap = heaps.get(kind) ?? { material: mesh.material, parts: [], meshes: [] };
    heaps.set(kind, heap);
    heap.parts.push(g);
    heap.meshes.push(mesh);
  });
  const skeleton = jointed(bones);
  root.userData.welded = true;
  for (const { material, meshes, parts } of heaps.values()) {
    const whole = parts.length > 1 ? (mergeGeometries(parts) as THREE.BufferGeometry | null) : parts[0];
    if (!whole) throw new Error(`The pieces of ${material.name} do not fit together.`);
    const first = meshes[0] as THREE.Mesh;
    for (const mesh of meshes) strip(mesh);
    root.add(skinned(whole, material, skeleton, first));
  }
  return root;
}

/** Another of the same, with joints and a mind of its own: the shape and the paint are shared. */
export function another<T extends THREE.Object3D>(root: T): T {
  const twin = new Map<THREE.Object3D, THREE.Object3D>();
  const old: THREE.SkinnedMesh[] = [];
  const copy = (o: THREE.Object3D): THREE.Object3D => {
    const data = o.userData;
    o.userData = {};
    const c = o.clone(false);
    o.userData = data;
    twin.set(o, c);
    for (const child of o.children) {
      if (child instanceof THREE.SkinnedMesh) old.push(child);
      else c.add(copy(child));
    }
    return c;
  };
  const made = copy(root) as T;
  const seen = new Map<object, unknown>();
  for (const [from, to] of twin) to.userData = follow(from.userData, twin, seen) as Record<string, unknown>;
  const first = old[0];
  if (first) {
    const skeleton = jointed(first.skeleton.bones.map((b) => twin.get(b) as THREE.Object3D));
    for (const mesh of old) made.add(skinned(mesh.geometry as THREE.BufferGeometry, mesh.material as THREE.Material, skeleton, mesh));
  }
  return made;
}

function skinned(g: THREE.BufferGeometry, material: THREE.Material, skeleton: Joints, like: THREE.Object3D): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(g, material);
  mesh.name = material.name;
  mesh.castShadow = like.castShadow;
  mesh.receiveShadow = like.receiveShadow;
  mesh.renderOrder = like.renderOrder;
  mesh.bind(skeleton, new THREE.Matrix4());
  // Working out how far it reaches costs more than drawing it. Whoever moves it knows whether it shows.
  mesh.frustumCulled = false;
  return mesh;
}

/** Takes the mesh away, and leaves its place if something moves by it. */
function strip(mesh: THREE.Mesh): void {
  mesh.geometry = NOTHING;
  mesh.castShadow = mesh.receiveShadow = false;
  // Three.js skips what has nothing to draw, but only after asking; this does not even ask.
  mesh.layers.disableAll();
}
const NOTHING = new THREE.BufferGeometry();

function flatIndexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  return g.setIndex(Array.from({ length: g.getAttribute("position").count }, (_, i) => i));
}
function turnOver(g: THREE.BufferGeometry): void {
  const a = (g.index as THREE.BufferAttribute).array;
  for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2] as number, a[i + 1] as number];
}

/** What a puppet knows about itself, with its own joints put in place of the other's. */
function follow(x: unknown, twin: Map<THREE.Object3D, THREE.Object3D>, seen: Map<object, unknown>): unknown {
  if (typeof x !== "object" || x === null) return x;
  if (x instanceof THREE.Object3D) return twin.get(x) ?? x;
  const had = seen.get(x);
  if (had) return had;
  if (x instanceof THREE.Vector2 || x instanceof THREE.Vector3 || x instanceof THREE.Quaternion || x instanceof THREE.Euler || x instanceof THREE.Matrix4 || x instanceof THREE.Color) return x.clone();
  if (Array.isArray(x)) {
    const list: unknown[] = [];
    seen.set(x, list);
    for (const one of x) list.push(follow(one, twin, seen));
    return list;
  }
  if (x instanceof Map) {
    const map = new Map<unknown, unknown>();
    seen.set(x, map);
    for (const [k, v] of x) map.set(follow(k, twin, seen), follow(v, twin, seen));
    return map;
  }
  if (Object.getPrototypeOf(x) !== Object.prototype) return x;
  const to: Record<string, unknown> = {};
  seen.set(x, to);
  for (const [k, v] of Object.entries(x)) to[k] = follow(v, twin, seen);
  return to;
}
