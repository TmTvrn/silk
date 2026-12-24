/**
 * The gentleman as a puppet, holding himself however a Traveller says. It knows
 * nothing of where he is seen from or what he stands behind: whoever hires him
 * puts `root` where it belongs, in world units, and shows and hides it.
 */
import * as THREE from "three";
import { clamp, clamp01, ease, lerp } from "../../../shared/math.ts";
import type { Cast, Script } from "../../stage/cast.ts";
import type { Bones } from "../../props/puppet/joints.ts";
import { bonesOf, joint } from "../../props/puppet/joints.ts";
import type { Traveller } from "../traveller/traveller.ts";
import type { Watch } from "../watch.ts";
import { Reach, UNIT, placeOf, px } from "./joints.ts";

const DETAIL = 0.1;
/** Pixels of the model to one of his sizes. */
const TALL = 553;
/** How far below the model's own middle his soles are. */
const SOLES = px(1309 - 860);
/** His legs are short, so he takes a great many steps: pixels to each side of the hip, and how much of each a foot is down for. */
const PACE = 78;
const DOWN = 0.6;
/** How far round he turns to go anywhere. */
const TURNED = 0.95;
/** How far up a rope he gets with one pull of each hand, in world units. */
const PULL = 1;

/** One of his things by itself: where its handle or its brim is, how it is turned, and its size. */
export interface Thing {
  x: number;
  y: number;
  angle: number;
  size: number;
}
export interface Bearing {
  /** World height that his `y` is measured from. */
  up?: number;
  /** His wings, if he was hired with them: 0 to 1, and the stroke they are in, -1 to 1. */
  open?: number;
  beat?: number;
  /** Where his case is while he has not got it with him. Left out, it is not to be seen. */
  luggage?: Thing | null;
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).divideScalar(UNIT);
/** Places on him, from the joint in his middle that everything hangs on (445, 1130 on his sheet, 70 behind the middle of his head). */
const on = (x: number, y: number, z: number): THREE.Vector3 => V(x, 1130 - y, z + 70);

const REST = on(178, 992, 36);
const CARRY = on(172, 962, 10);
/** His hat as far off as his arm goes, on the side of the hand that has it; and held to his front. */
const DOFFED = on(168, 400, 74);
const BARE = on(46, 806, 176);
const BRIM = V(128, -4, 44);
const LIPS = on(34, 674, 138);
/** From his wrist to where he holds things. */
const PALM = px(46);

interface Hand {
  readonly o: 1 | -1;
  readonly arm: Reach;
  /** Which way the hand was made to point, and what its fingers bend about. */
  readonly made: THREE.Vector3;
  readonly bend: THREE.Vector3;
  readonly fingers: readonly THREE.Object3D[];
}
interface Leg {
  readonly o: 1 | -1;
  readonly reach: Reach;
  readonly phase: number;
}

export class Gentleman {
  readonly root: THREE.Group;
  private readonly script: Script<"gentleman">;
  private readonly bones: Bones;
  private readonly body: THREE.Object3D;
  private readonly bodyY: number;
  private readonly head: THREE.Object3D;
  private readonly hat: THREE.Object3D;
  private readonly luggage: THREE.Object3D;
  /** His hat as it sits on his head. */
  private readonly worn: THREE.Matrix4;
  private readonly hands: readonly [Hand, Hand];
  private readonly legs: readonly Leg[];

  /** Resolves to something that gives one of him, and then another. Without wings he is a good deal lighter. */
  static async hire(cast: Cast, winged = false): Promise<() => Gentleman> {
    const { next, script } = await cast.hire("gentleman", { detail: DETAIL, who: winged ? "winged" : "plain" });
    // The model itself keeps still, or the next one would be copied in the middle of something.
    next();
    return () => new Gentleman(next(), script);
  }

  private constructor(root: THREE.Group, script: Script<"gentleman">) {
    this.root = root;
    this.script = script;
    root.visible = false;
    root.rotation.order = "ZYX";
    const bones = (this.bones = bonesOf(root));
    this.body = joint(bones, "body");
    this.bodyY = this.body.position.y;
    this.head = joint(bones, "head");
    this.hat = joint(bones, "hat");
    this.luggage = joint(bones, "suitcase");
    this.luggage.matrixAutoUpdate = this.hat.matrixAutoUpdate = false;
    // They grow through it, and stay behind when it is lifted.
    for (const k of ["feelerL", "feelerR"]) {
      const feeler = joint(bones, k);
      feeler.position.add(this.hat.position);
      this.head.add(feeler);
    }
    this.worn = new THREE.Matrix4().makeTranslation(this.hat.position);
    // It goes about by itself, so that it can be taken off.
    root.add(this.hat);
    const hand = (o: 1 | -1): Hand => {
      const k = o < 0 ? "L" : "R";
      const made = new THREE.Vector3(o * 0.72, -0.69, 0).normalize();
      return {
        o, made, arm: new Reach(bones, `arm${k}`, `fore${k}`, `hand${k}`), bend: new THREE.Vector3(-0.22, -0.1 * o, -o).normalize(),
        fingers: [0, 1, 2, 3].flatMap((i) => [0, 1, 2].map((j) => joint(bones, `finger${i}${j}${k}`)))
      };
    };
    this.hands = [hand(-1), hand(1)];
    this.legs = ([-1, 1] as const).flatMap((o) => ["In", "Out"].map((n, i): Leg => {
      const k = n + (o < 0 ? "L" : "R");
      return { o, reach: new Reach(bones, `thigh${k}`, `shin${k}`, `foot${k}`), phase: (o > 0 ? 0.5 : 0) + (i ? 0.5 : 0) };
    }));
  }

  /** Every frame that he shows, after the Traveller has been settled. */
  pose(me: Traveller, w: Watch, { beat = 0, luggage = null, open = 0, up = 0 }: Bearing = {}): void {
    const { body, bones, head, root } = this;
    const { air, bare, climb, hat, hush, low, speed, turned } = me;
    const k = (me.size * UNIT) / TALL;
    const t = w.time;
    const brisk = Math.min(1, speed);
    const carried = clamp01((Math.abs(me.laid) - 0.9) * 3);
    const loose = Math.max(air, carried * 0.7);

    // Three-quarters on to wherever he is going, and more than that to a rope he has to hug.
    const yaw = turned * (TURNED + 0.35 * climb);
    root.scale.setScalar(k);
    root.rotation.set(0, yaw, me.laid - turned * me.lean);
    const { z: tip } = root.rotation;
    root.position.set(me.x - Math.sin(tip) * SOLES * k, up + me.y + Math.cos(tip) * SOLES * k, 0);
    root.position.x -= climb * Math.sin(yaw) * px(168) * k;

    const step = ((me.walked / me.size) * TALL) / ((2 * PACE) / DOWN);
    const drop = px(108 * low * (1 - climb) + 10 * brisk);
    const breath = Math.sin(t * 1.7 + me.x * 0.1);
    body.visible = true;
    body.position.y = this.bodyY - drop + px(11) * brisk * Math.abs(Math.sin(step * Math.PI * 2)) + px(2.5) * breath;
    // He bows with it: it would not be civil otherwise.
    body.rotation.set(0.24 * low * (1 - climb) + 0.16 * hat * (1 - low) + 0.14 * bare, 0, 0.05 * brisk * Math.sin(step * Math.PI * 2));

    const over = me.over;
    const idle = Math.sin(t * 0.7 + 1) * Math.sin(t * 0.43);
    head.rotation.set(-0.2 * low + 0.12 * hat + 0.3 * bare - 0.25 * climb, -turned * 1.7 * over + 0.12 * idle * (1 - brisk), 0.07 * idle + 0.16 * hat * turned, "YXZ");
    this.gaze(me, w, yaw + head.rotation.y);
    // Talking to himself, or his teeth chattering.
    joint(bones, "jaw").rotation.x = 0.1 * hat + clamp01(low * 2 - 1.1) * (0.07 + 0.06 * Math.sin(t * 44)) * (1 - hush);
    for (const o of [-1, 1]) joint(bones, o < 0 ? "feelerL" : "feelerR").rotation.set(-0.1 * brisk, 0, o * (0.05 * Math.sin(t * 2.1 + o) + 0.35 * low) + 0.12 * Math.max(0, Math.sin(t * 0.9 + o * 2)) * Math.sin(t * 23));

    this.legs.forEach(({ o, phase, reach }, i) => {
      const u = (((step + phase) % 1) + 1) % 1;
      const swing = u < DOWN ? 0 : (u - DOWN) / (1 - DOWN);
      to.copy(reach.rest);
      const along = u < DOWN ? 1 - (2 * u) / DOWN : -1 + 2 * swing * swing * (3 - 2 * swing);
      to.z += px(PACE) * along * brisk;
      to.y += drop + px(34) * Math.sin(swing * Math.PI) * brisk;
      if (me.sits) {
        to.z += px(120 + 26 * i);
        to.y += px(18) * Math.max(0, Math.sin(t * 1.4 + i));
      }
      // Nothing under them; or a rope between them.
      const kick = Math.sin(t * (carried > 0 ? 9 : 5) + i * 1.9);
      to.y += px(34 + 22 * kick) * loose;
      to.z += px(64 * kick - 30) * loose;
      to.lerp(grip.copy(on(o * 20, 1210 - 26 * i, 100 + 34 * Math.sin(me.y * 5 + i * 1.7))), climb);
      pole.set(o * (0.25 + 0.7 * low), 0, 1);
      to.applyAxisAngle(ACROSS, -body.rotation.x);
      reach.to(to, pole);
      reach.hand.rotation.x = 0.5 * loose - 0.6 * climb;
    });

    const { free, holds } = this.sort(me);
    this.placeHat(me, free.o);
    this.reach(me, w, free, step, brisk, false);
    this.reach(me, w, holds, step, brisk, me.luggage);
    if (me.luggage) this.carry(me, holds);
    else if (luggage) this.put(this.luggage, luggage, up);
    this.luggage.visible = me.luggage || luggage !== null;
    if (bones.wingL) this.script.fly(root, open, beat);
  }

  /** Only what he left behind him: his hat, and his case. */
  leave(hat: Thing, luggage: Thing, up: number): void {
    this.body.visible = false;
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(1);
    this.hat.visible = this.luggage.visible = true;
    this.put(this.hat, hat, up);
    this.put(this.luggage, luggage, up);
  }

  /** Which hand has the case. He does not change over for anybody: the other is his hat hand. */
  private sort(me: Traveller): { free: Hand; holds: Hand } {
    const [left, right] = this.hands;
    return me.right ? { free: left, holds: right } : { free: right, holds: left };
  }

  /** At you, when you are near; and he blinks. */
  private gaze(me: Traveller, w: Watch, turn: number): void {
    const [dx, dy] = [w.youX - me.x, w.youY - me.y - 1.3 * me.size];
    const near = clamp01(2.4 - Math.sqrt(dx * dx + dy * dy) / 5) * (1 - me.over);
    const side = clamp((Math.atan2(dx, 4) - turn) * near, -0.42, 0.42);
    const lift = clamp(Math.atan2(dy, 6) * near, -0.35, 0.35);
    const blink = (w.time * 0.37 + me.x) % 1 < 0.03 ? 0.12 : 1;
    for (const k of ["eyeL", "eyeR"]) {
      const eye = joint(this.bones, k);
      eye.rotation.set(-lift, side, 0);
      eye.scale.y = blink;
    }
  }

  /** On his head; on its way off it; or held to his front. Its place is kept in the space of his body until it is put. */
  private placeHat({ bare, hat, low }: Traveller, o: number): void {
    const { body, head } = this;
    const off = ease((hat - 0.12) / 0.88);
    head.updateMatrix();
    m.copy(head.matrix).multiply(this.worn).decompose(at, turn, one);
    hatAt.set(o * DOFFED.x, DOFFED.y - px(40) * low, DOFFED.z);
    spin.setFromEuler(angles.set(-0.12, 0, -o * 0.62));
    // Up first, and then out.
    at.y += px(70) * Math.sin(off * Math.PI) * 0.6;
    at.lerp(hatAt, off);
    turn.slerp(spin, off);
    hatAt.set(o * BARE.x, BARE.y, BARE.z);
    spin.setFromEuler(angles.set(1.25, 0, -o * 0.2));
    at.lerp(hatAt, bare);
    turn.slerp(spin, bare);
    hatIn.compose(at, turn, ONE);
    body.updateMatrix();
    this.hat.matrix.copy(body.matrix).multiply(hatIn);
    this.hat.matrixWorldNeedsUpdate = this.hat.visible = true;
  }

  private reach(me: Traveller, w: Watch, hand: Hand, step: number, brisk: number, laden: boolean): void {
    const { arm, bend, fingers, made, o } = hand;
    const { climb, low } = me;
    const swing = Math.sin(step * Math.PI * 2 + (o > 0 ? Math.PI : 0)) * brisk;
    let stretch = 1;
    let curl = laden ? 1.25 : 0.25;
    const from = laden ? CARRY : REST;
    to.set(o * from.x, from.y + px(64) * low, from.z + px((laden ? 16 : 58) * swing));
    way.set(o * 0.2, -1, laden ? 0.1 : 0.25 + 0.4 * swing).normalize();
    pole.set(o, 0.1, -0.6);
    if (!laden) {
      const reaching = clamp01(Math.max(me.hat, me.bare) / 0.1);
      if (reaching > 0) {
        grip.copy(BRIM);
        grip.x *= o;
        grip.applyMatrix4(hatIn);
        dir.copy(grip).sub(joint(this.bones, o < 0 ? "armL" : "armR").position).normalize();
        grip.addScaledVector(dir, -PALM);
        to.lerp(grip, reaching);
        way.lerp(dir, reaching).normalize();
        pole.lerp(dir.set(o, -0.7, 0.2), reaching);
        curl = lerp(curl, 0.7, reaching);
        stretch = 1 + 0.18 * reaching;
      }
      // He has only the one, and his hat comes first.
      const hush = me.hush * (1 - reaching);
      if (hush > 0.02) {
        to.lerp(grip.set(o * LIPS.x, LIPS.y, LIPS.z), hush);
        way.lerp(dir.set(-o * 0.25, 1, 0.1), hush).normalize();
        pole.lerp(dir.set(o, -0.5, 0.2), hush);
      }
    }
    if (climb > 0.02) {
      // A hand that has hold of it stays where it is, and he goes by.
      const u = (((me.y / PULL + (o > 0 ? 0.5 : 0)) % 1) + 1) % 1;
      const far = u < DOWN ? 1 - (2 * u) / DOWN : -1 + 2 * ease((u - DOWN) / (1 - DOWN));
      const high = ((far * PULL * DOWN) / 2 / me.size) * TALL;
      const open = u < DOWN ? 0 : Math.sin(((u - DOWN) / (1 - DOWN)) * Math.PI);
      grip.copy(on(o * 14, 560 - high, 158 + 34 * open));
      to.lerp(grip, climb);
      way.lerp(dir.set(-o * 0.35, 0.85, 0.35), climb).normalize();
      pole.lerp(dir.set(o, -0.4, -0.2), climb);
      stretch = lerp(stretch, 1.42, climb);
      curl = lerp(curl, 1.3 - 0.9 * open, climb);
    }
    curl += 0.06 * Math.sin(w.time * 1.3 + o);
    arm.to(to, pole, stretch);
    arm.point(made, way);
    fingers.forEach((finger, i) => {
      // One finger stays up, for silence.
      const by = i >= 3 && i < 6 ? lerp(curl, 0, me.hush) : lerp(curl, 1.5, me.hush);
      finger.quaternion.setFromAxisAngle(bend, by * (i % 3 ? 0.9 : 0.7));
    });
  }

  /** His case, by its handle, a little behind the rest of him. */
  private carry(me: Traveller, { arm, made, o }: Hand): void {
    const { luggage, root } = this;
    m.copy(placeOf(arm.hand, root));
    // From where he stands to the inside of his own space.
    inside.copy(root.matrix).invert();
    m.premultiply(inside);
    at.copy(made).multiplyScalar(px(34)).applyMatrix4(m);
    spin.setFromEuler(angles.set(-me.swing, 0, 0)).multiply(turn.setFromEuler(angles.set(0, (o * Math.PI) / 2, 0)));
    luggage.matrix.compose(at, spin, ONE);
    luggage.matrixWorldNeedsUpdate = true;
  }

  /** Somewhere in the world, wherever he is himself. */
  private put(what: THREE.Object3D, { angle, size, x, y }: Thing, up: number): void {
    const { root } = this;
    root.updateMatrix();
    at.set(x, y + up, 0);
    what.matrix.compose(at, spin.setFromEuler(angles.set(0, 0, angle)), one.setScalar((size * UNIT) / TALL));
    what.matrix.premultiply(inside.copy(root.matrix).invert());
    what.matrixWorldNeedsUpdate = true;
  }
}

const ACROSS = new THREE.Vector3(1, 0, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const [to, pole, way, dir, grip, at, hatAt, one] = Array.from({ length: 8 }, () => new THREE.Vector3()) as [
  THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3
];
const [turn, spin] = [new THREE.Quaternion(), new THREE.Quaternion()];
const [m, inside, hatIn] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
const angles = new THREE.Euler();
