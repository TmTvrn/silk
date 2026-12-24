/** One that has only just hatched, as a model: a ball of wool that sleeps, and wakes, and has a good look at you. */
import type * as THREE from "three";
import type { Script } from "../../stage/cast.ts";
import type { Bones } from "../../props/puppet/joints.ts";
import { bonesOf, joint } from "../../props/puppet/joints.ts";
import type { Hatchling } from "../staff/hatchling.ts";
import type { Watch } from "../watch.ts";
import { UNIT, px } from "./joints.ts";

/** Pixels of the model across half of one, and from its middle to the ground: up on its feet, and lying down. */
const ROUND = 103;
const STANDS = 150;
const LIES = 128;

export class Little {
  readonly root: THREE.Group;
  private readonly script: Script<"hatchling">;
  private readonly bones: Bones;
  private readonly eyes: readonly THREE.Object3D[];
  private readonly legs: readonly { joint: THREE.Object3D; side: number; row: number }[];
  /** How far curled up it was left. */
  private was = -1;

  constructor(root: THREE.Group, script: Script<"hatchling">) {
    this.root = root;
    this.script = script;
    const bones = (this.bones = bonesOf(root));
    this.eyes = [joint(bones, "eyeL"), joint(bones, "eyeR")];
    this.legs = [-1, 1].flatMap((side) => [0, 1, 2, 3].map((row) => ({ joint: joint(bones, `thigh${row}${side < 0 ? "L" : "R"}`), side, row })));
  }

  pose(h: Hatchling, w: Watch, up: number, z: number): void {
    const { bones, root } = this;
    const { asleep, size } = h;
    const s = (size * UNIT) / ROUND;
    const breath = Math.sin(w.time * 1.5 + h.x * 4) * 0.03 * asleep;
    // What goes down comes out at the sides.
    const flat = h.squash + breath;
    root.scale.set(s * (1 - flat * 0.5), s * (1 + flat), s);
    root.position.set(h.x, up + h.y + px(STANDS + (LIES - STANDS) * asleep) * s * (1 + flat), z);
    root.rotation.set(0, h.turn * asleep, h.roll * asleep);
    // Fast asleep, there is nothing more to it.
    if (asleep === 1 && this.was === 1) return;
    this.was = asleep;
    this.script.curl(root, asleep);
    const awake = 1 - asleep;
    joint(bones, "body").rotation.set(-h.pitch * awake * 0.6, h.yaw * awake, 0, "YXZ");
    // It has never seen one before, and tips its head.
    joint(bones, "head").rotation.z += h.tilt * awake;
    for (const eye of this.eyes) eye.scale.y = h.blink;
    for (const { joint: leg, row, side } of this.legs) leg.rotation.y += awake * 0.1 * h.fidget * Math.sin(h.clock * 9 + row * 1.8 + side);
  }
}
