/** Its arms and feet: soft sleeves with nothing in them but wool, so they bend while they can, and then they stretch. */
import * as THREE from "three";
import type { Supple } from "../../../../assets/puppets/silkworm.js";
import { clamp, damp, ease, lerp } from "../../../shared/math.ts";
import type { Point } from "../../../shared/point.ts";
import type { Sim } from "../../../sim/sim.ts";
import type { Arm } from "../arms.ts";
import { ARMS } from "../arms.ts";
import type { LarvaRig } from "../larvaRig.ts";
import { isBound } from "../larvaRig.ts";
import type { Chain, Spot } from "./chain.ts";

type Bones = Readonly<Record<string, THREE.Object3D>>;

/** Fuller than they were made: from where you sit they are a few pixels wide. */
const STOUT = 1.22;
/** How far off its middle the surface of the head is for a hand that passes in front of it, in head radii. */
const CLEAR = 1.12;

interface Sleeve {
  readonly arm: Arm;
  readonly shoulder: Spot;
  readonly bones: readonly [THREE.Object3D, THREE.Object3D, THREE.Object3D];
  /** Which way each part points as it was made. */
  readonly ways: readonly [THREE.Vector3, THREE.Vector3];
  /** And how long it is. */
  readonly spans: readonly [number, number];
  /** How surely it is the hand that has your line, 0 to 1. */
  held: number;
  /** Whether it passes in front of the face, 1, or behind the head, -1. */
  before: number;
}

export class Arms3 {
  private readonly sleeves: readonly Sleeve[];
  /** Wrapped up with the rest of it, 0 to 1. */
  private bound = 0;

  constructor(root: THREE.Object3D, bones: Bones, chain: Chain) {
    this.sleeves = ARMS.map((arm) => {
      const k = arm < 0 ? "L" : "R";
      const parts = [bones[`arm${k}`], bones[`fore${k}`], bones[`hand${k}`]] as [THREE.Object3D, THREE.Object3D, THREE.Object3D];
      const [a, b, c] = parts.map((o) => o.getWorldPosition(new THREE.Vector3())) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      for (const o of parts) loosen(root, o);
      return { arm, shoulder: chain.spot(a, 0), bones: parts, ways: [b.clone().sub(a).normalize(), c.clone().sub(b).normalize()], spans: [a.distanceTo(b), b.distanceTo(c)], held: 0, before: -1 };
    });
  }

  /** `size` is how large the head is against how it was made, and `R` its radius now. */
  pose(rig: LarvaRig, sim: Sim, chain: Chain, size: number, R: number, dt: number): void {
    const { crown, segments, skin } = rig;
    const head = segments[0] as Point;
    const curled = ease(rig.rolling.tight);
    this.bound += ((isBound(sim.larva) ? 1 : 0) - this.bound) * damp(16, dt);
    const bound = Math.max(this.bound, curled);
    for (const sleeve of this.sleeves) {
      const { arm, bones, shoulder, spans, ways } = sleeve;
      const hand = rig.arms.hands[arm > 0 ? 1 : 0];
      const busy = rig.arms.onLine[arm > 0 ? 1 : 0];
      sleeve.held += ((rig.arms.holder === arm ? 1 : 0) - sleeve.held) * damp(30, dt);
      to.set(lerp(head.x + hand.x * skin.head, rig.hold.x, sleeve.held), lerp(head.y + hand.y * skin.head, rig.hold.y, sleeve.held), 0);
      // Asleep, a hand under its cheek: not over its eye, which is lower on this face than on the drawn one.
      if (sim.act === "sleep" && !busy) to.addScaledVector(cheek.set(crown.x, crown.y, 0), -0.5 * R);
      // Folded over its stomach, when the slime has it.
      to.x = lerp(to.x, head.x + R * (crown.y * 0.36 * arm - crown.x * 1.25), bound);
      to.y = lerp(to.y, head.y + R * (-crown.x * 0.36 * arm - crown.y * 1.25), bound);
      // In front of its face, never through it.
      const near = Math.hypot(to.x - head.x, to.y - head.y) / (R * CLEAR);
      to.z = near < 1 && !busy ? Math.max(0.05, R * CLEAR * Math.sqrt(1 - near * near)) : 0.05;
      to.z = lerp(to.z, R, bound);

      // From the side of its chest while it hangs, and up by its cheek when it reaches.
      const reach = ((to.x - head.x) * crown.x + (to.y - head.y) * crown.y) / R;
      chain.carry(shoulder, from);
      cheek.set(head.x + R * (crown.y * 0.86 * arm - crown.x * 0.42), head.y + R * (-crown.x * 0.86 * arm - crown.y * 0.42), 0.04);
      from.lerp(cheek, 0.45 + 0.55 * ease((reach + 0.7) / 1.2));

      way.subVectors(to, from);
      const palm = 0.34 * size;
      const far = Math.max(0.12, way.length() - palm);
      way.normalize();
      const own = (spans[0] + spans[1]) * size;
      const share = spans[0] / (spans[0] + spans[1]);
      // Out to the side, by as much as is left over once it has got there.
      const bow = far < own ? Math.min(0.24, Math.sqrt(own * own - far * far) * 0.5) + 0.03 : 0.03;
      out.set(-way.y * arm, way.x * arm, 0);
      if (out.x * crown.y * arm - out.y * crown.x * arm < -0.25) out.negate();
      out.z = 0.35;
      out.normalize();
      elbow.copy(from).addScaledVector(way, far * share).addScaledVector(out, bow);
      // An arm that has hold of your line goes up behind its head, so that you can see its face; one that is up to something goes across.
      sleeve.before += ((near < 1.1 && !busy ? 1 : -1) - sleeve.before) * damp(18, dt);
      clear(elbow, head, R, sleeve.before);
      wrist.copy(from).addScaledVector(way, far);
      clear(wrist, head, R, sleeve.before);
      const thin = size * STOUT * Math.min(1, Math.pow(own / far, 0.35)) * (1 - 0.35 * bound);
      dir.subVectors(elbow, from);
      stretch(bones[0], from, dir, ways[0], thin, dir.length() / spans[0]);
      dir.subVectors(wrist, elbow);
      stretch(bones[1], elbow, dir, ways[1], thin, dir.length() / spans[1]);
      // The hand goes on the way the arm was going, whatever the sleeve does.
      dir.lerp(way, 0.5);
      stretch(bones[2], wrist, dir, ways[1], size * STOUT, size * 1.05);
    }
  }
}

type Seam = Supple["measure"]["seams"][number];
/** How many rings down each pair is. Further apart than they were made, or four feet on a wall are one lump. */
const PAIRS = [1.4, 2.9, 4.4, 5.9] as const;

interface Foot {
  readonly bone: THREE.Object3D;
  readonly pair: number;
  readonly row: Arm;
  readonly spot: Spot;
  readonly way: THREE.Vector3;
  /** How surely it has hold of something, 0 to 1. */
  held: number;
}

export class Feet3 {
  private readonly feet: readonly Foot[];
  /** From the hip to the sole, as it was made. */
  private readonly long: number;

  constructor(root: THREE.Object3D, bones: Bones, { measure }: Supple, chain: Chain) {
    this.long = measure.foot * 1.6;
    this.feet = Object.entries(measure.feet).map(([name, way]) => {
      const bone = bones[name] as THREE.Object3D;
      const pair = Number(name[4]);
      const on = PAIRS[pair - 1] as number;
      const ring = Math.floor(on);
      const [a, b] = [measure.seams[ring] as Seam, measure.seams[ring + 1] as Seam];
      const at = a.at.clone().lerp(b.at, on - ring).addScaledVector(way, lerp(a.r, b.r, on - ring) * 0.9);
      loosen(root, bone);
      return { bone, pair, row: name.endsWith("L") ? -1 : 1, spot: chain.spot(at, ring), way: way.clone(), held: 0 };
    });
  }

  pose(rig: LarvaRig, sim: Sim, chain: Chain, t: number, dt: number): void {
    const l = sim.larva;
    const curled = ease(rig.rolling.tight);
    const tucked = isBound(l) ? 0.7 : lerp(1, 0.75, curled);
    const beam = l.state === "anchor";
    for (const foot of this.feet) {
      const { bone, pair, row, spot, way: made } = foot;
      const sole = rig.feet.sole(pair - 1, row);
      foot.held += ((beam ? 0.6 : 0) - foot.held) * damp(14, dt);
      const size = chain.carry(spot, from, turn);
      const own = this.long * size;
      way.copy(made).applyQuaternion(turn);
      along.set(0, 1, 0).applyQuaternion(turn);
      // Hanging, they tread the air a little, one pair after another.
      way.addScaledVector(along, 0.32 * Math.sin(t * 5 - pair * 1.2 + row)).normalize();
      let long = own * 1.12 * tucked;
      const hold = sole.hold * (1 - curled);
      let wide = Math.min(1.1, Math.sqrt((own * 1.4) / long));
      if (hold > 0.01) {
        // The near row stands a little toward you, or you would never know it had feet.
        const near = Math.max(0.12, from.z + 0.06);
        to.set(sole.x, sole.y, near);
        from.lerp(hip.set(lerp(from.x, sole.x, -0.25), from.y, near * 0.9), 0.6 * hold);
        to.sub(from);
        const far = Math.max(0.05, to.length());
        way.lerp(to.divideScalar(far), hold).normalize();
        long = lerp(long, Math.min(far * 1.08, own * 4), hold);
        wide = lerp(wide, clamp(Math.sqrt((own * 2) / long), 0.8, 1.35), hold);
      }
      stretch(bone, from, way, made, size * wide, long / this.long, along, UP);
    }
  }
}

/** Brings what would be inside the head out in front of it, or behind. */
function clear(p: THREE.Vector3, head: Point, R: number, side: number): void {
  const near = Math.hypot(p.x - head.x, p.y - head.y) / (R * CLEAR);
  if (near < 1) p.z = R * CLEAR * Math.sqrt(1 - near * near) * side;
}

/** Takes a joint off its neighbour, so that it can be put anywhere. */
export function loosen(root: THREE.Object3D, bone: THREE.Object3D): void {
  root.add(bone);
  bone.matrixAutoUpdate = false;
}

/** Puts a joint at `p`, pointing along `dir` what pointed along `made`: `wide` times as thick and `long` times as long. */
function stretch(bone: THREE.Object3D, p: THREE.Vector3, dir: THREE.Vector3, made: THREE.Vector3, wide: number, long: number, ref = TOWARD, refMade = TOWARD): void {
  basis(now, dir, ref);
  basis(then, made, refMade).transpose();
  now.scale(sizes.set(wide, long, wide)).multiply(then);
  bone.matrix.copy(now).setPosition(p);
  bone.matrixWorldNeedsUpdate = true;
}
function basis(m: THREE.Matrix4, dir: THREE.Vector3, ref: THREE.Vector3): THREE.Matrix4 {
  y.copy(dir).normalize();
  x.crossVectors(y, ref);
  if (x.lengthSq() < 1e-4) x.set(1, 0, 0);
  x.normalize();
  return m.makeBasis(x, y, z.crossVectors(x, y));
}

const TOWARD = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const now = new THREE.Matrix4();
const then = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const [x, y, z, sizes, to, from, hip, cheek, way, out, elbow, wrist, dir, along] = Array.from({ length: 14 }, () => new THREE.Vector3()) as [
  THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3
];
