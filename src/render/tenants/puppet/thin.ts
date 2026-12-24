/**
 * Whoever is fifty pixels tall needs neither six kinds of cloth nor a hair on
 * the back of a hand. This makes a welded model over for the far side of the
 * room: points closer together than anybody can tell are made one, and what it
 * was painted with goes into the points, so that one paint does for everybody.
 */
import * as THREE from "three";

type Mesh = THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>;
/** Across each square of paint, once it has been made small enough to be read off by the point. */
const SWATCH = 32;

/** One paint for all of them. How dull a place is, and how much of a metal, is in its points. */
const PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
PAINT.name = "far";
PAINT.onBeforeCompile = (s): void => {
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 finish; varying vec3 vFinish;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFinish = finish;");
  s.fragmentShader = s.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vFinish;")
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vFinish.x;")
    .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFinish.y;")
    .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * vFinish.z;");
};

/** What is kept of a point: where it is, which way it faces, its colour, and its finish. Those that are made one share them out. */
const EACH = 12;

/** `apart` is how close together two points have to be, in the model's own units, before they are one. `shine` is a little light of its own, for whoever would be lost without. */
export function thin(root: THREE.Group, apart: number, shine = 0): void {
  const meshes = root.children.filter((c): c is Mesh => c instanceof THREE.SkinnedMesh);
  const first = meshes[0];
  if (!first) return;
  const pots: number[] = [];
  const joints: number[] = [];
  const counts: number[] = [];
  const index: number[] = [];
  for (const mesh of meshes) {
    const g = mesh.geometry;
    const [at, normal, uv, colour, who] = ["position", "normal", "uv", "color", "skinIndex"].map((n) => g.getAttribute(n) as THREE.BufferAttribute | undefined);
    if (!at || !normal || !who || !g.index) continue;
    const look = lookOf(mesh.material);
    const to = new Uint32Array(at.count);
    const met = new Map<string, number>();
    for (let i = 0; i < at.count; i++) {
      const [x, y, z, bone] = [at.getX(i), at.getY(i), at.getZ(i), who.getX(i)];
      const key = `${Math.round(x / apart)},${Math.round(y / apart)},${Math.round(z / apart)},${bone}`;
      let pot = met.get(key);
      if (pot === undefined) {
        met.set(key, (pot = joints.length));
        joints.push(bone);
        counts.push(0);
        for (let j = 0; j < EACH; j++) pots.push(0);
      }
      to[i] = pot;
      const [r, g2, b, rough, metal, own] = look(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
      const [cr, cg, cb] = colour && mesh.material.vertexColors ? [colour.getX(i), colour.getY(i), colour.getZ(i)] : [1, 1, 1];
      const all = [x, y, z, normal.getX(i), normal.getY(i), normal.getZ(i), r * cr, g2 * cg, b * cb, rough, metal, own + shine];
      for (let j = 0; j < EACH; j++) pots[pot * EACH + j] = (pots[pot * EACH + j] as number) + (all[j] as number);
      counts[pot] = (counts[pot] as number) + 1;
    }
    const drawn = new Set<string>();
    const from = g.index.array;
    for (let i = 0; i < from.length; i += 3) {
      const [a, b, c] = [to[from[i] as number] as number, to[from[i + 1] as number] as number, to[from[i + 2] as number] as number];
      if (a === b || b === c || a === c) continue;
      const least = Math.min(a, b, c);
      // The same three the same way round are the same.
      const key = least === a ? `${a},${b},${c}` : least === b ? `${b},${c},${a}` : `${c},${a},${b}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      index.push(a, b, c);
    }
  }
  const n = joints.length;
  const column = (start: number, size: number): THREE.BufferAttribute => {
    const out = new Float32Array(n * size);
    for (let i = 0; i < n; i++) for (let j = 0; j < size; j++) out[i * size + j] = (pots[i * EACH + start + j] as number) / (counts[i] as number);
    return new THREE.BufferAttribute(out, size);
  };
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", column(0, 3));
  g.setAttribute("normal", column(3, 3));
  g.setAttribute("color", column(6, 3));
  g.setAttribute("finish", column(9, 3));
  const [bones, weights] = [new Uint16Array(n * 4), new Uint8Array(n * 4)];
  joints.forEach((bone, i) => {
    bones[i * 4] = bone;
    weights[i * 4] = 255;
  });
  g.setAttribute("skinIndex", new THREE.BufferAttribute(bones, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4, true));
  g.setIndex(index);

  const far = new THREE.SkinnedMesh(g, PAINT);
  far.name = PAINT.name;
  far.frustumCulled = false;
  far.bind(first.skeleton, first.bindMatrix);
  for (const mesh of meshes) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  root.add(far);
}

/** What a paint comes to at one place: its colour, how dull it is, how much of a metal, and how much light it has of its own. */
type Look = (u: number, v: number) => readonly [r: number, g: number, b: number, rough: number, metal: number, own: number];

function lookOf(m: THREE.Material): Look {
  // A spark in an eye, which is as bright as it is whatever the light.
  if (m instanceof THREE.MeshBasicMaterial) return () => [m.color.r * 0.3, m.color.g * 0.3, m.color.b * 0.3, 1, 0, 1];
  if (!(m instanceof THREE.MeshStandardMaterial)) return () => [0.1, 0.1, 0.1, 1, 0, 0];
  const { b, g, r } = m.color;
  const own = r + g + b > 0 ? (m.emissiveIntensity * (m.emissive.r + m.emissive.g + m.emissive.b)) / (r + g + b) : 0;
  const colour = swatch(m.map);
  const finish = swatch(m.roughnessMap);
  const [rough, metal] = [m.roughness, m.metalness];
  return (u, v) => {
    const c = colour?.(u, v);
    const f = finish?.(u, v);
    return [
      r * (c ? linear(c[0]) : 1), g * (c ? linear(c[1]) : 1), b * (c ? linear(c[2]) : 1),
      Math.min(1, rough * (f ? f[1] / 255 : 1)), metal * (f ? f[2] / 255 : 1), own
    ];
  };
}
const linear = (v: number): number => ((v / 255 + 0.055) / 1.055) ** 2.4;

type Swatch = (u: number, v: number) => readonly [number, number, number];
const swatches = new WeakMap<THREE.Texture, Swatch>();
function swatch(t: THREE.Texture | null): Swatch | null {
  if (!t) return null;
  const had = swatches.get(t);
  if (had) return had;
  const { data, size } = pixels(t);
  const at = (x: number): number => Math.floor((x - Math.floor(x)) * size) % size;
  const read: Swatch = (u, v) => {
    const i = (at(v) * size + at(u)) * 4;
    return [data[i] as number, data[i + 1] as number, data[i + 2] as number];
  };
  swatches.set(t, read);
  return read;
}

/** Some of it was painted, and the ply of a thread is worked out. */
function pixels(t: THREE.Texture): { data: ArrayLike<number>; size: number } {
  if (t instanceof THREE.DataTexture) {
    const { data, width } = t.image as { data: Uint8Array; width: number };
    return { data, size: width };
  }
  const card = new OffscreenCanvas(SWATCH, SWATCH).getContext("2d", { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  card.imageSmoothingQuality = "high";
  card.drawImage(t.image as ImageBitmap, 0, 0, SWATCH, SWATCH);
  return { data: card.getImageData(0, 0, SWATCH, SWATCH).data, size: SWATCH };
}
