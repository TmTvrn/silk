/**
 * Her, put away: a few hundred turns of yarn over the shape she makes when she
 * hangs from you, laid from the foot up. Only what faces you is there. The turns
 * are in the order in which they are wound, so to wind is to show more of them.
 */
import * as THREE from "three";
import type { Surfaces } from "../../../../assets/puppets/puppet.js";
import { clamp01, ease, lerp, vary } from "../../../shared/math.ts";

/** How far up she is and how wide there, in world units, measured from her middle with her head up. */
const HER: readonly (readonly [number, number])[] = [
  [-11.2, 0.12], [-10.8, 0.5], [-10, 0.85], [-9, 1.75], [-8.2, 2.6], [-7, 3.2], [-5.7, 3.36], [-4.4, 3.15], [-3.3, 2.35], [-2.6, 1.78],
  [-1.8, 1.95], [-0.7, 2.4], [0.3, 2], [1.4, 2.02], [2.5, 1.8], [3.3, 1.3], [4.1, 0.85], [4.6, 0.3]
];
export const FOOT = -11.2;
export const TOP = 4.6;
/** What is left of eight legs, on either side; and her two great eyes. It never quite hides who it was. */
const STUMPS = [-1.7, -0.95, -0.2, 0.5] as const;
const EYES = { v: 2.35, u: 0.5, out: 0.28 } as const;

const YARN = 0.074;
const GAP = 0.118;
const ALONG = 34;
const ROUND = 4;
/** Units of yarn to one repeat of what it is painted with. */
const REPEAT = 1.1;

export function girthAt(v: number): number {
  let i = 1;
  while (i < HER.length - 1 && v > (HER[i] as readonly [number, number])[0]) i++;
  const [[a, ra], [b, rb]] = [HER[i - 1], HER[i]] as [readonly [number, number], readonly [number, number]];
  return lerp(ra, rb, ease((v - a) / (b - a)) * 0.5 + clamp01((v - a) / (b - a)) * 0.5);
}
const bump = (x: number, wide: number): number => Math.exp(-((x / wide) ** 2));
/** A spot on her, `a` round from the middle of the front. */
function skin(v: number, a: number, out: number, to: THREE.Vector3): THREE.Vector3 {
  const side = Math.abs(Math.sin(a)) ** 5;
  let r = girthAt(v) + out;
  for (const s of STUMPS) r += 0.3 * bump(v - s, 0.2) * side;
  const u = Math.sin(a) * r;
  const eyes = EYES.out * bump(v - EYES.v, 0.34) * (bump(u - EYES.u, 0.34) + bump(u + EYES.u, 0.34));
  return to.set(u, v - TOP, Math.cos(a) * r * 0.8 + eyes);
}

interface Parts {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
  index: number[];
}
const [p, q, along, out, across, n] = Array.from({ length: 6 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];

/** One turn, from one edge of her to the other. `lean` is how much higher it ends than it began. */
function layTurn(g: Parts, v: number, lean: number, lift: number, seed: number): void {
  const thick = YARN * (0.9 + 0.22 * vary(seed, 1));
  const dim = 0.82 + 0.2 * vary(seed, 2);
  const turned = vary(seed, 3);
  const at = (i: number, to: THREE.Vector3): THREE.Vector3 => {
    const a = (i / ALONG - 0.5) * 3.5;
    // It goes slack a little here and there, as anything wound by hand does.
    const wave = 0.035 * Math.sin(a * 2.3 + seed) + 0.02 * Math.sin(a * 5.1 + seed * 2.7);
    return skin(Math.min(TOP - 0.02, Math.max(FOOT + 0.02, v + lean * Math.sin(a * 0.9) + wave)), a, lift, to);
  };
  const first = g.position.length / 3;
  let long = vary(seed, 4) * REPEAT;
  for (let i = 0; i <= ALONG; i++) {
    at(i - 0.5, q);
    along.copy(at(i + 0.5, p)).sub(q).normalize();
    at(i, p);
    const a = (i / ALONG - 0.5) * 3.5;
    out.set(Math.sin(a), 0, Math.cos(a));
    // Which way her skin faces up and down.
    out.y = -(girthAt(p.y + TOP + 0.05) - girthAt(p.y + TOP - 0.05)) / 0.1;
    out.addScaledVector(along, -out.dot(along)).normalize();
    across.crossVectors(along, out);
    if (i) long += q.distanceTo(p) * 2;
    for (let j = 0; j <= ROUND; j++) {
      const f = (j / ROUND - 0.5) * 3.6;
      n.copy(out).multiplyScalar(Math.cos(f)).addScaledVector(across, Math.sin(f));
      g.position.push(p.x + n.x * thick, p.y + n.y * thick, p.z + n.z * thick);
      g.normal.push(n.x, n.y, n.z);
      g.uv.push(turned + f / 6.283, long / REPEAT);
      const c = dim * (0.3 + 0.7 * ease((Math.cos(f) + 0.3) / 1.1));
      g.color.push(c, c ** 1.1, c ** 1.22);
      if (i === ALONG || j === ROUND) continue;
      const k = first + i * (ROUND + 1) + j;
      g.index.push(k, k + ROUND + 1, k + 1, k + 1, k + ROUND + 1, k + ROUND + 2);
    }
  }
}
function finish(g: Parts): THREE.BufferGeometry {
  const made = new THREE.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2], ["color", 3]] as const) made.setAttribute(name, new THREE.Float32BufferAttribute(g[name], size));
  made.setAttribute("_wear", new THREE.Float32BufferAttribute(new Float32Array(g.position.length / 3), 1));
  made.setIndex(g.index);
  // Whichever way round that came out, it is to be seen from in front.
  const [i, j, k] = g.index.slice(0, 3) as [number, number, number];
  p.fromArray(g.position, j * 3).sub(q.fromArray(g.position, i * 3));
  across.fromArray(g.position, k * 3).sub(q);
  if (p.cross(across).dot(out.fromArray(g.normal, i * 3)) < 0) {
    const a = (made.index as THREE.BufferAttribute).array;
    for (let t = 0; t < a.length; t += 3) [a[t + 1], a[t + 2]] = [a[t + 2] as number, a[t + 1] as number];
  }
  return made;
}
const parts = (): Parts => ({ position: [], normal: [], uv: [], color: [], index: [] });

/** Turns, in the order they are laid, and what is under them so that nothing of her shows between. */
export class Bundle {
  readonly root = new THREE.Group();
  private readonly layers: { mesh: THREE.Mesh; ends: number[]; heights: number[] }[] = [];

  constructor(mats: Surfaces) {
    const turns: { v: number; lean: number; lift: number }[] = [];
    for (let v = FOOT + 0.1; v < TOP - 0.05; v += GAP) turns.push({ v, lean: 0.1 + 0.16 * Math.sin(v * 0.8), lift: 0 });
    // Over those, bundles that cross the other way.
    for (let v = FOOT + 1; v < TOP - 1; v += 0.19) if (Math.sin(v * 2.1) > -0.35) turns.push({ v, lean: -0.75 + 0.3 * Math.sin(v * 1.3), lift: YARN * 1.1 });
    turns.sort((a, b) => a.v + Math.abs(a.lean) - (b.v + Math.abs(b.lean)));
    this.layer(mats.thread as THREE.Material, turns.map(({ v, lean }) => v + Math.abs(lean)), (g, i) => {
      const { v, lean, lift } = turns[i] as (typeof turns)[number];
      layTurn(g, v, lean, lift, i * 1.37);
    });
    const rows = 90;
    const high = (i: number): number => lerp(FOOT, TOP, i / rows);
    this.layer(mats.under as THREE.Material, Array.from({ length: rows }, (_, i) => high(i + 1) + 0.35), (g, i) => {
      const first = g.position.length / 3;
      for (const v of [high(i), high(i + 1)]) {
        for (let j = 0; j <= 24; j++) {
          const a = (j / 24 - 0.5) * 3.4;
          skin(v, a, -YARN * 0.8, p);
          g.position.push(p.x, p.y, p.z);
          g.normal.push(Math.sin(a), 0, Math.cos(a));
          g.uv.push(j / 3, v);
          g.color.push(0.5, 0.45, 0.38);
        }
      }
      for (let j = 0; j < 24; j++) g.index.push(first + j, first + j + 1, first + j + 25, first + j + 1, first + j + 26, first + j + 25);
    });
    this.wind(FOOT);
  }

  /** As far up as this. */
  wind(level: number): void {
    for (const { ends, heights, mesh } of this.layers) {
      let i = 0;
      while (i < heights.length && (heights[i] as number) <= level + 0.05) i++;
      mesh.geometry.setDrawRange(0, i ? (ends[i - 1] as number) : 0);
    }
  }

  private layer(material: THREE.Material, heights: number[], lay: (g: Parts, i: number) => void): void {
    const g = parts();
    const ends = heights.map((_, i) => {
      lay(g, i);
      return g.index.length;
    });
    const mesh = new THREE.Mesh(finish(g), material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.layers.push({ mesh, ends, heights });
    this.root.add(mesh);
  }
}
