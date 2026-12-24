/** One of its four skins as a puppet, posed by the rig: a soft body on the rope, and everything that hangs on it. */
import type { Group, Object3D } from "three";
import * as THREE from "three";
import type { Mood, Supple } from "../../../../assets/puppets/silkworm.js";
import { damp, ease, lerp } from "../../../shared/math.ts";
import type { Sim } from "../../../sim/sim.ts";
import type { Rgb } from "../../engine/colour.ts";
import { GOLD, PALE } from "../../palette.ts";
import { OPENS, SEGMENTS, aside, radiusAt } from "../anatomy.ts";
import type { LarvaRig } from "../larvaRig.ts";
import type { Complexion } from "../skin.ts";
import { swellOf } from "../skin.ts";
import type { Spot } from "./chain.ts";
import { Chain } from "./chain.ts";
import { Head, yawOf } from "./head.ts";
import { Arms3, Feet3, loosen } from "./limbs.ts";

/** Its head against the drawn one: a face this small has to be all face. */
export const BIG = 1.2;
/** The same for its body, bead by bead: a drawn bead bulges past its neighbours, and a stuffed one has to be cut fuller toward the tail. */
const STOUT = [0.9, 1, 1.02, 1.04, 1.06, 1.1, 1.18, 1.3] as const;
/** Light of its own, so that it is the palest thing in the shaft wherever it is. */
const OWN: Rgb = [0.17, 0.16, 0.145];
const EMBER: Rgb = [1, 0.72, 0.42];
const DULL: Rgb = [0.6, 0.54, 0.47];
const SLIMY: Rgb = [0.62, 0.66, 0.86];
const INKY: Rgb = [0.035, 0.04, 0.05];
/** What the lamp is given to make bone of the wool, which is yellower. */
const BONY: readonly Rgb[] = [[0.95, 0.98, 1.08], [0.93, 0.98, 1.1], [0.98, 1.05, 1.2], [1.15, 1.2, 1.1]];

/** What a later skin has inside it that can be lit. */
interface Within {
  uGlow?: { value: number };
  uTime?: { value: number };
}

export class Doll {
  readonly root: Group;
  readonly chain: Chain;
  readonly parts: Supple;
  private readonly head: Head;
  private readonly arms: Arms3;
  private readonly feet: Feet3;
  private readonly tail: Object3D;
  private readonly tailAt: Spot;
  private readonly tailMade: THREE.Matrix4;
  private readonly mood: Mood;
  private readonly within: Within | undefined;
  /** How wet it is, 0 to 1. */
  private wet = 0;
  private readonly rolls = new Float64Array(9);
  private breath = 0;
  private fresh = true;

  constructor(root: Group) {
    this.root = root;
    root.updateMatrixWorld(true);
    const data = root.userData as Supple & { bones: Record<string, Object3D>; u?: Within };
    const { bones } = data;
    this.parts = data;
    this.chain = new Chain(data.nodes, data.bind, data.measure);
    this.tail = bones.tail as Object3D;
    this.tailAt = this.chain.spot(this.tail.getWorldPosition(p), 7);
    loosen(root, this.tail);
    this.arms = new Arms3(root, bones, this.chain);
    this.feet = new Feet3(root, bones, data, this.chain);
    this.head = new Head(root, bones, data.measure);
    this.tailMade = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(data.bind[8] as THREE.Matrix4)).invert();
    this.mood = (data.skin.material as THREE.Material).userData.mood as Mood;
    this.within = data.u;
  }

  /** It was somewhere else, or somebody else: nothing it was in the middle of matters now. */
  forget(): void {
    this.fresh = true;
  }

  pose(rig: LarvaRig, sim: Sim, c: Complexion, time: number, dt: number): void {
    const R = radiusAt(rig, 0) * BIG;
    this.breath += dt * 2.7;
    this.turn(rig, dt);
    const swell = swellOf(c, time);
    this.chain.lay(rig.segments, (i) => radiusAt(rig, i) * (STOUT[i] as number) * (1 + Math.sin(this.breath - i * 0.75) * 0.028) * swell, R * 0.62, this.rolls);
    const size = this.head.pose(rig, sim, R * lerp(1, swell, 0.4), time, dt);
    this.arms.pose(rig, sim, this.chain, size, R, dt);
    this.feet.pose(rig, sim, this.chain, time, dt);
    this.wag(rig);
    this.wet += ((sim.larva.slime > 0 ? 1 : 0) - this.wet) * damp(9, dt);
    this.colour(rig, c, time);
    this.fresh = false;
  }

  /** The neck goes with the face, and the rest comes round after it, the tail last. */
  private turn(rig: LarvaRig, dt: number): void {
    // Its own turn goes round and round when it tumbles; a stuffed neck cannot.
    const body = Math.sin(rig.roll) * 1.3;
    const yaw = yawOf(rig);
    const { rolls } = this;
    for (let j = 0; j < rolls.length; j++) {
      const to = lerp(yaw, body, ease((j + 0.6) / 3));
      rolls[j] = this.fresh ? to : (rolls[j] as number) + (to - (rolls[j] as number)) * damp(30 - 2.2 * j, dt);
    }
  }

  /** The little horn: always the last to hear. */
  private wag(rig: LarvaRig): void {
    const { horn, segments } = rig;
    const size = this.chain.carry(this.tailAt, p, q);
    const a = segments[SEGMENTS - 2] as { x: number; y: number };
    const b = segments[SEGMENTS - 1] as { x: number; y: number };
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const back = aside(rig, Math.PI);
    const i = (SEGMENTS - 1) * 2;
    let late = Math.atan2(horn.dy, horn.dx) - Math.atan2(((b.y - a.y) / d) * 0.72 + (rig.across[i + 1] as number) * back * 0.9, ((b.x - a.x) / d) * 0.72 + (rig.across[i] as number) * back * 0.9);
    late -= Math.round(late / (Math.PI * 2)) * Math.PI * 2;
    late = Math.max(-1.1, Math.min(1.1, late));
    const { matrix } = this.tail;
    matrix.makeRotationZ(late).multiply(m.makeRotationFromQuaternion(q)).multiply(this.tailMade).scale(s.set(size * 0.8, size * 0.56, size * 0.56));
    matrix.setPosition(p);
    this.tail.matrixWorldNeedsUpdate = true;
  }

  /** The pull of the line in it, a blow, an old skin, and at the very end something else. */
  private colour({ dark, instar }: LarvaRig, { charge, pain, shed, strain }: Complexion, time: number): void {
    const { uShine, uTint } = this.mood;
    tint(uTint.value, BONY[instar] as Rgb, EMBER, charge * (instar === 3 ? 0.12 : 0.3));
    if (shed < OPENS) blend(uTint.value, DULL, ease(shed / OPENS));
    blend(uTint.value, SLIMY, 0.8 * this.wet);
    if (dark > 0) blend(uTint.value, INKY, ease(dark * 1.3));
    tint(uShine.value, OWN, GOLD, charge * 0.5);
    const lit = (1 + charge * 0.45 + strain * 1.4) * (1 - 0.98 * dark);
    uShine.value.multiplyScalar(lit);
    const flash = pain * 0.42;
    uShine.value.r += PALE[0] * flash;
    uShine.value.g += PALE[1] * flash;
    uShine.value.b += PALE[2] * flash;
    if (this.within?.uGlow) this.within.uGlow.value = ((instar === 3 ? 1.4 : 1) + charge * 0.35 + strain * 1.1 + pain * 0.5) * (1 - dark);
    if (this.within?.uTime) this.within.uTime.value = time;
  }
}

const tint = (to: THREE.Color, a: Rgb, b: Rgb, k: number): THREE.Color => to.setRGB(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
const blend = (to: THREE.Color, [r, g, b]: Rgb, k: number): THREE.Color => to.setRGB(lerp(to.r, r, k), lerp(to.g, g, k), lerp(to.b, b, k));
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const q = new THREE.Quaternion();
const m = new THREE.Matrix4();
