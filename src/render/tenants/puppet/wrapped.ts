/** The guests, put to bed: they breathe, and they try, and when nobody is left inside there is the draught. */
import * as THREE from "three";
import { clamp01 } from "../../../shared/math.ts";
import type { Bones } from "../../props/puppet/joints.ts";
import { bonesOf } from "../../props/puppet/joints.ts";
import type { Bed, Kind } from "../guests/wrapped.ts";
import { UNIT, px } from "./joints.ts";

/** Which of the six each of them is. Nobody made a grub: it was never easy to say who that was. */
export const WHO = { beetle: "beetle", cricket: "cricket", moth: "moth", snail: "snail", grub: "plain" } as const satisfies Record<Kind, string>;
/** Pixels of the model to one of a guest's sizes, from top to toe; and half as wide as the silk is. */
const LONG = 367;
const WIDE: Record<Kind, number> = { beetle: 160, cricket: 88, moth: 118, snail: 118, grub: 146 };
/** Where the joints down the middle are, in sizes from the head. */
const JOINTS = [0, 0.63, 1.27, 1.9] as const;
/** Pixels of the empty one to a size, how far down its rope it begins, and how long the rope is that shows. */
const SACK = 480;
const ROPE = 402;

export class Wrapped {
  readonly root: THREE.Group;
  private readonly bones: Bones;
  private readonly kind: Kind;
  private readonly name: string;

  constructor(root: THREE.Group, kind: Kind) {
    this.root = root;
    this.kind = kind;
    this.name = WHO[kind];
    this.bones = bonesOf(root);
    supple(root, this.name);
  }

  private joint(name: string): THREE.Object3D | undefined {
    return this.bones[this.name + name];
  }

  /** `yaw` is how far they are turned from you, `z` how far they are in front, and `bald` for one who has had something else put on his head. */
  pose(b: Bed, up: number, size: number, yaw: number, z: number, bald: boolean): void {
    const { kind, root } = this;
    const { clock, effort } = b;
    const s = (size * UNIT) / LONG;
    const thin = 0.45 + 0.55 * b.full;
    root.scale.set(s * thin, s, s * thin);
    root.rotation.set(0.12 * effort * Math.sin(clock * 5.3), yaw, b.angle, "ZYX");
    const above = 0.18 * size;
    root.position.set(b.x - Math.sin(b.angle) * above, up + b.y + Math.cos(b.angle) * above, z);

    // They bend like something held at the top: hardly at all there, and most at the feet.
    const across = (u: number): number => effort * Math.sin(clock * 9 - u * 3.4) * 0.3 * u * (0.5 + u);
    for (const i of [1, 2, 3]) {
      const bend = this.joint(`Bend${i}`);
      if (!bend) continue;
      const u = i / 3;
      const lean = Math.atan2(across(u + 0.02) - across(u - 0.02), 0.04 * 1.9);
      const y = -px((JOINTS[i] as number) * LONG);
      bend.rotation.z = lean;
      bend.position.set(px(across(u) * LONG) / thin + Math.sin(lean) * y, y - Math.cos(lean) * y, 0);
    }
    const elbow = this.joint("Elbow");
    if (elbow) {
      const wide = WIDE[kind] * (1 - 0.35 * Math.abs(b.pushAt - 0.45));
      elbow.position.set(b.pushSide * px(wide * (0.5 + 0.2 * b.push) + 42 * b.push) + px(across(b.pushAt) * LONG), -px(b.pushAt * 1.9 * LONG - 24 * b.push), px(20));
      elbow.rotation.z = b.pushSide * 0.9 * b.push;
    }

    const feel = Math.sin(clock * (1.1 + effort * 7)) * (0.06 + 0.1 * effort);
    for (const o of [-1, 1]) {
      const k = o < 0 ? "L" : "R";
      const lag = feel * (o > 0 ? 1 : 0.7);
      this.turn(`Feeler${k}`, -lag * 1.3);
      this.turn(`Whip${k}`, -Math.sin(clock * (1.1 + effort * 7) - 0.8) * (0.09 + 0.16 * effort));
      this.turn(`Eye${k}`, -lag * 1.6);
      // Knees that would not go in, and wings that would not either.
      this.turn(`Thigh${k}`, o * effort * 0.22 * Math.max(0, Math.sin(clock * 8 + o)));
      this.turn(`Shin${k}`, -o * effort * 0.12 * Math.sin(clock * 8 + o - 0.7));
      const flutter = effort * 0.5 * Math.abs(Math.sin(clock * 13 + o * 0.4)) + 0.05 * (1 + Math.sin(clock * 0.9 + o));
      const [fore, hind] = [this.joint(`Fore${k}`), this.joint(`Hind${k}`)];
      if (fore) fore.rotation.y = -o * flutter;
      if (hind) hind.rotation.y = -o * flutter * 0.6;
    }
    const horn = this.joint("Horn");
    if (horn) {
      horn.visible = !bald;
      horn.rotation.z = feel * 0.5;
    }
  }

  private turn(name: string, by: number): void {
    const bone = this.joint(name);
    if (bone) bone.rotation.z = by;
  }
}

/** A bed with nobody in it. */
export class EmptyBed {
  readonly root: THREE.Group;
  private readonly bones: Bones;

  constructor(root: THREE.Group) {
    this.root = root;
    this.bones = bonesOf(root);
  }

  /** (x, y) is where it hangs from, `swing` how far it has swung, and `late` how far whatever is loose has. */
  pose(x: number, y: number, size: number, swing: number, late: number, yaw: number): void {
    const { root } = this;
    const s = (size * UNIT) / SACK;
    root.scale.setScalar(s);
    root.rotation.set(0, yaw, swing, "ZYX");
    root.position.set(x, y + px(ROPE) * s, 0);
    const gape = Math.abs(swing) * 0.5 + 0.03;
    this.turn("Sack", swing * 0.35);
    this.turn("SideL", -gape + late * 0.4);
    this.turn("SideR", gape + late * 0.4);
    this.turn("EndL", (late - swing) * 1.6);
    this.turn("EndR", (late - swing) * 1.3);
  }
  private turn(name: string, by: number): void {
    const bone = this.bones[`empty${name}`];
    if (bone) bone.rotation.z = by;
  }
}

const done = new WeakSet<THREE.BufferGeometry>();

/** Shares the cloth between the joints down the middle, by how far down it is, so that it bends and does not break. Once does for all of a kind. */
function supple(root: THREE.Group, name: string): void {
  const bones = bonesOf(root);
  for (const mesh of root.children) {
    if (!(mesh instanceof THREE.SkinnedMesh)) continue;
    const g = mesh.geometry as THREE.BufferGeometry;
    if (done.has(g)) continue;
    done.add(g);
    const index = (b: THREE.Object3D | undefined): number => mesh.skeleton.bones.indexOf(b as THREE.Bone);
    const main = index(bones[name]);
    const spine = [main, ...[1, 2, 3].map((i) => index(bones[`${name}Bend${i}`]))];
    if (spine.some((i) => i < 0)) continue;
    const [at, who, much] = [g.getAttribute("position"), g.getAttribute("skinIndex"), g.getAttribute("skinWeight")];
    for (let i = 0; i < at.count; i++) {
      if (who.getX(i) !== main) continue;
      const down = clamp01((-at.getY(i) * UNIT) / LONG / 1.9) * 3;
      const j = Math.min(2, Math.floor(down));
      const k = down - j;
      const share = k * k * (3 - 2 * k);
      who.setXY(i, spine[j] as number, spine[j + 1] as number);
      much.setXY(i, 1 - share, share);
    }
    who.needsUpdate = much.needsUpdate = true;
  }
}
