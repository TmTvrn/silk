/**
 * Lays nine joints along a rope of eight beads. The rope is flat, as the game
 * is; the joints turn about it, so the body has a front, a back and two sides.
 */
import type { Bone, Matrix4, Quaternion } from "three";
import * as THREE from "three";
import type { Measure } from "../../../../assets/puppets/silkworm.js";
import { clamp, clamp01, lerp } from "../../../shared/math.ts";
import type { Point } from "../../../shared/point.ts";

/** How much of the bend it was modelled with, tail tucked away behind, is left when it hangs. */
const TUCK = 0.13;
/** How far past the last bead the last joint is, in radii of it. */
const END = 0.7;

/** A place on the body as it was made: which two joints it is between, and how far on. */
export interface Spot {
  readonly at: THREE.Vector3;
  readonly ring: number;
  readonly on: number;
}

export class Chain {
  /** How large each joint is now, against how it was made. */
  readonly size: Float64Array;
  readonly places: readonly THREE.Vector3[];
  readonly turns: readonly Quaternion[];
  private readonly nodes: readonly Bone[];
  private readonly unbind: readonly Matrix4[];
  private readonly measure: Measure;
  /** How far down the body each joint is, 0 at the neck and 1 at the tail. */
  private readonly down: readonly number[];
  private readonly along = new Float64Array(16);

  constructor(nodes: readonly Bone[], bind: readonly Matrix4[], measure: Measure) {
    this.nodes = nodes;
    this.measure = measure;
    this.unbind = bind.map((m) => m.clone().invert());
    this.size = new Float64Array(nodes.length).fill(1);
    this.places = nodes.map(() => new THREE.Vector3());
    this.turns = nodes.map(() => new THREE.Quaternion());
    const run = [0];
    measure.seams.forEach(({ at }, i) => i && run.push((run[i - 1] as number) + at.distanceTo((measure.seams[i - 1] as { at: THREE.Vector3 }).at)));
    this.down = run.map((d) => d / (run.at(-1) as number));
  }

  /** `radius` is how stout the rope is at each bead, `neck` how far down it the body begins, and `rolls` how far round each joint is turned. */
  lay(rope: readonly Point[], radius: (bead: number) => number, neck: number, rolls: ArrayLike<number>): void {
    const { along, down, measure, nodes, places, size, turns } = this;
    for (let i = 1; i < rope.length; i++) along[i] = (along[i - 1] as number) + between(rope[i - 1] as Point, rope[i] as Point);
    const last = rope.length - 1;
    const end = (along[last] as number) + radius(last) * END;
    for (let j = 0; j < nodes.length; j++) {
      const far = lerp(Math.min(neck, end * 0.4), end, down[j] as number);
      let i = 1;
      while (i < last && (along[i] as number) < far) i++;
      const u = (far - (along[i - 1] as number)) / Math.max(1e-4, (along[i] as number) - (along[i - 1] as number));
      const p = places[j] as THREE.Vector3;
      curve(rope, i - 1, u, p);
      const { at, r } = measure.seams[j] as Measure["seams"][number];
      p.z = at.z * TUCK * Math.cos(rolls[j] as number);
      const k = clamp01(u);
      size[j] = lerp(radius(i - 1), radius(i), k) / r;
    }
    for (let j = 0; j < nodes.length; j++) {
      const a = places[Math.max(0, j - 1)] as THREE.Vector3;
      const b = places[Math.min(nodes.length - 1, j + 1)] as THREE.Vector3;
      up.subVectors(a, b);
      if (up.lengthSq() < 1e-8) up.set(0, 1, 0);
      up.normalize();
      const flat = Math.hypot(up.x, up.y) || 1;
      side.set(up.y / flat, -up.x / flat, 0);
      out.crossVectors(side, up);
      const roll = rolls[j] as number;
      const [c, s] = [Math.cos(roll), Math.sin(roll)];
      front.copy(out).multiplyScalar(c).addScaledVector(side, s);
      side.crossVectors(up, front);
      const node = nodes[j] as Bone;
      node.matrix.makeBasis(side, up, front);
      const turn = (turns[j] as Quaternion).setFromRotationMatrix(node.matrix);
      const k = size[j] as number;
      node.matrix.compose(places[j] as THREE.Vector3, turn, one.set(k, k, k));
      node.matrixWorldNeedsUpdate = true;
    }
  }

  /** Where something at `at` on `ring` goes, `at` being where it was when it was made. */
  spot(at: THREE.Vector3, ring: number): Spot {
    const { seams } = this.measure;
    const a = (seams[ring] as { at: THREE.Vector3 }).at;
    const d = (seams[ring + 1] as { at: THREE.Vector3 }).at.clone().sub(a);
    return { at: at.clone(), ring, on: clamp(at.clone().sub(a).dot(d) / d.lengthSq(), 0, 1) };
  }

  /** Puts in `p` where that spot is now, in `turn` how the body is turned there, and returns how large it is. */
  carry({ at, ring, on }: Spot, p: THREE.Vector3, turn?: Quaternion): number {
    const { nodes, size, turns, unbind } = this;
    p.copy(at).applyMatrix4(unbind[ring] as Matrix4).applyMatrix4((nodes[ring] as Bone).matrix);
    q.copy(at).applyMatrix4(unbind[ring + 1] as Matrix4).applyMatrix4((nodes[ring + 1] as Bone).matrix);
    p.lerp(q, on);
    turn?.copy(turns[ring] as Quaternion).slerp(turns[ring + 1] as Quaternion, on);
    return lerp(size[ring] as number, size[ring + 1] as number, on);
  }
}

const up = new THREE.Vector3();
const side = new THREE.Vector3();
const out = new THREE.Vector3();
const front = new THREE.Vector3();
const one = new THREE.Vector3();
const q = new THREE.Vector3();

const between = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);

/** A smooth way through the beads: `u` of the way from bead `i` to the next, and straight on past the last. */
function curve(rope: readonly Point[], i: number, u: number, to: THREE.Vector3): void {
  const last = rope.length - 1;
  const b = rope[i] as Point;
  const c = rope[i + 1] as Point;
  if (u >= 1) {
    to.set(b.x + (c.x - b.x) * u, b.y + (c.y - b.y) * u, 0);
    return;
  }
  const a = rope[Math.max(0, i - 1)] as Point;
  const d = rope[Math.min(last, i + 2)] as Point;
  const u2 = u * u;
  const u3 = u2 * u;
  const [ka, kb, kc, kd] = [-u3 + 2 * u2 - u, 3 * u3 - 5 * u2 + 2, -3 * u3 + 4 * u2 + u, u3 - u2];
  to.set((a.x * ka + b.x * kb + c.x * kc + d.x * kd) / 2, (a.y * ka + b.y * kb + c.y * kc + d.y * kd) / 2, 0);
}
