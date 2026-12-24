/** Its head: eyes with lids that say what the drawing's say, jaws, and two feelers that are always a little late. */
import type { Object3D } from "three";
import * as THREE from "three";
import type { Measure } from "../../../../assets/puppets/silkworm.js";
import { clamp, clamp01, ease, lerp } from "../../../shared/math.ts";
import type { Point } from "../../../shared/point.ts";
import { Spring } from "../../../shared/spring.ts";
import type { Sim } from "../../../sim/sim.ts";
import { ARENA } from "../../../sim/tuning.ts";
import type { LarvaRig } from "../larvaRig.ts";
import { loosen } from "./limbs.ts";

type Bones = Readonly<Record<string, Object3D>>;

/** Lids, in radians up from the middle of the eye: well open, wide with alarm, and shut. */
const OPEN = 1.02;
const WIDE = 1.35;
const SHUT = -0.86;
/** As far as a feeler will go from where it grew. */
const SWING = 1.3;
/** How far they hang below where they grew, which is a bench's idea of rest: held out like that they are two more arms. */
const DROOP = 0.42;

interface Side {
  readonly s: -1 | 1;
  readonly eye: Object3D;
  readonly upper: Object3D;
  readonly lower: Object3D;
  readonly jaw: Object3D;
  readonly feeler: Object3D;
  readonly tip: Object3D;
  readonly root: Spring;
  readonly end: Spring;
}

export class Head {
  private readonly bone: Object3D;
  private readonly mouth: Object3D;
  private readonly mouthAt: number;
  private readonly sides: readonly Side[];
  /** From its own joint to the middle of it. */
  private readonly middle: THREE.Vector3;
  private readonly made: number;
  private readonly was: Point = { x: 0, y: 0 };
  private readonly wind: Point = { x: 0, y: 0 };

  constructor(root: Object3D, bones: Bones, { head }: Measure) {
    this.bone = bones.head as Object3D;
    this.mouth = bones.mouth as Object3D;
    this.mouthAt = this.mouth.position.z;
    this.middle = head.at.clone().sub(this.bone.getWorldPosition(new THREE.Vector3()));
    this.made = head.r;
    loosen(root, this.bone);
    this.sides = ([-1, 1] as const).map((s) => {
      const k = s < 0 ? "L" : "R";
      const upper = bones[`lidU${k}`] as Object3D;
      const lower = bones[`lidD${k}`] as Object3D;
      upper.rotation.order = lower.rotation.order = "ZYX";
      return { s, eye: bones[`eye${k}`] as Object3D, upper, lower, jaw: bones[`jaw${k}`] as Object3D, feeler: bones[`feeler${k}`] as Object3D, tip: bones[`tip${k}`] as Object3D, root: new Spring(17, 0.32), end: new Spring(12, 0.28) };
    });
  }

  /** `R` is how large it is to be. Returns that against how it was made. */
  pose(rig: LarvaRig, sim: Sim, R: number, t: number, dt: number): number {
    const { crown, face, segments } = rig;
    const at = segments[0] as Point;
    const size = R / this.made;
    // Round toward what it is looking at, and down over its own cheeks, or a little up, toward her.
    turned.set(lerp(face.tip, 0.3, ease(rig.rolling.tight)), yawOf(rig), 0, "YXZ");
    y.set(crown.x, crown.y, 0);
    x.set(crown.y, -crown.x, 0);
    m.makeBasis(x, y, z.set(0, 0, 1)).multiply(own.makeRotationFromEuler(turned));
    this.bone.matrix.copy(m).scale(z.set(size, size, size));
    z.copy(this.middle).applyMatrix4(this.bone.matrix);
    this.bone.matrix.setPosition(at.x - z.x, at.y - z.y, -z.z);
    this.bone.matrixWorldNeedsUpdate = true;
    this.look(rig);
    this.bite(rig, sim, t);
    this.feel(rig, sim, at, R, t, dt);
    return size;
  }

  private look({ dark, mind }: LarvaRig): void {
    const open = mind.open * (1 - mind.blink);
    const { brow, joy, wince } = mind;
    const slant = brow * 0.5;
    const raised = open > 1 ? lerp(OPEN, WIDE, clamp01((open - 1) * 3)) : lerp(SHUT, OPEN, clamp01(open));
    // A slant only shows on a lid that has come down.
    const upper = lerp(lerp(raised - Math.abs(brow) * 0.3, WIDE, joy), 0.12, wince);
    const lower = lerp(lerp(-OPEN - 0.2 + (1 - clamp01(open)) * 0.25, 0.72, joy), -0.12, wince);
    const big = 1 + 0.16 * clamp((open - 1) * 3, 0, 1);
    for (const side of this.sides) {
      side.eye.scale.setScalar(big);
      side.upper.rotation.set(-Math.max(SHUT, upper), 0, side.s * lerp(slant * (1 - joy), 0.5, wince));
      side.lower.rotation.set(-lower, 0, -side.s * 0.5 * wince);
      side.eye.visible = dark < 0.98 || open > 0.05;
    }
  }

  private bite(rig: LarvaRig, { act, larva }: Sim, t: number): void {
    const { gape, keen } = rig.face.jaws(larva, t);
    const out = act === "fight" && keen ? 1 : 0;
    this.mouth.position.z = this.mouthAt + 0.12 * out;
    for (const { jaw, s } of this.sides) {
      jaw.rotation.z = s * gape * 3.2;
      jaw.scale.setScalar(1 + 0.6 * out);
    }
  }

  /** They hang, they trail, and they stand up when it does not like something. */
  private feel(rig: LarvaRig, sim: Sim, at: Point, R: number, t: number, dt: number): void {
    const { crown, mind } = rig;
    const { larva: l } = sim;
    const { was, wind } = this;
    if (dt > 0) {
      const k = 1 - Math.exp(-18 * dt);
      const jump = Math.hypot(at.x - was.x, at.y - was.y) > 4;
      const flying = l.state === "fling" || l.state === "soar" || l.state === "zip";
      wind.x += ((flying ? l.vx : jump ? 0 : (at.x - was.x) / dt) - wind.x) * k;
      wind.y += ((flying ? l.vy : jump ? 0 : (at.y - was.y) / dt) - wind.y) * k;
      was.x = at.x;
      was.y = at.y;
    }
    const speed = Math.hypot(wind.x, wind.y);
    const blown = Math.min(1.5, speed * 0.06) / Math.max(speed, 1e-3);
    const lean = Math.atan2(crown.y, crown.x) - Math.PI / 2;
    const alarm = clamp01((mind.open - 1) * 3) * 0.75 + mind.joy * 0.35 + mind.brow * 0.18 - mind.wince * 0.3;
    for (const side of this.sides) {
      const { end, feeler, root, s, tip } = side;
      // Out and down, from a head that is upright.
      const grew = lean + (s > 0 ? -0.65 : Math.PI + 0.65);
      const dx = Math.cos(grew) - wind.x * blown;
      const dy = Math.sin(grew) - 0.15 - wind.y * blown;
      let to = Math.atan2(dy, dx) - grew;
      to -= Math.round(to / (Math.PI * 2)) * Math.PI * 2;
      to = clamp(to + s * (alarm - DROOP + 0.05 * Math.sin(t * 1.3 + s) + 0.12 * Math.max(0, Math.sin(t * 0.9 + s * 2) - 0.86) * 7 * Math.sin(t * 22)), -SWING, SWING);
      // There is a wall in the way: it lies up along that.
      if (l.state === "cling" && l.side === s) to = lerp(to, s * 0.75, clamp01((Math.abs(at.x) + R * 1.7 - ARENA.HALF_WIDTH) / R));
      feeler.rotation.z = root.to(to, dt);
      tip.rotation.z = end.to(to * 0.75, dt);
    }
  }
}

/** How far round its face is: far enough to see that there is a side to it, never so far that you lose the other eye. */
export const yawOf = ({ away, face, rolling }: LarvaRig): number => lerp(face.turn * 1.12 - away.at, rolling.way * 0.42, ease(rolling.tight));

const turned = new THREE.Euler();
const m = new THREE.Matrix4();
const own = new THREE.Matrix4();
const x = new THREE.Vector3();
const y = new THREE.Vector3();
const z = new THREE.Vector3();
