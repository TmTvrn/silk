/** A letter of the sign. It is bolted to the corner of the building, or was: it gives when you land on it, and shakes when the current comes. */
import type * as THREE from "three";
import { SIGNS } from "../../../../../assets/puppets/letter.js";
import type { Letter } from "../../../../sim/types.ts";
import { clamp } from "../../../../shared/math.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Senses } from "../../senses.ts";
import { middleOf, shakeOf, signOf, TURNED } from "../draw/letter.ts";
import type { GuestMind } from "../mind.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

export class LetterPuppet implements GuestPuppet<"letter"> {
  readonly root: THREE.Group;
  private readonly sign: THREE.Object3D;
  private readonly signs: readonly (readonly [string, THREE.Object3D])[];

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    this.sign = joint(bones, "sign");
    this.signs = SIGNS.map((name) => [name, joint(bones, `sign${name}`)]);
  }

  pose(g: Letter, m: GuestMind, now: Senses): void {
    const { root, sign, signs } = this;
    const own = signOf(g.id);
    for (const [name, bone] of signs) bone.visible = name === own;
    root.position.set(middleOf(g) + shakeOf(g, m), g.y, -1);
    // Turned toward the street, and a little toward you.
    sign.rotation.y = -g.side * Math.acos(TURNED) * 0.9;
    const held = now.taut > 0 && Math.abs(now.youY - g.y) < 3 && Math.sign(now.youX) === g.side && Math.abs(now.youX) > 8 ? now.taut : 0;
    sign.rotation.z = 0.008 * Math.sin(m.clock * 0.9 + g.id) * now.sway + clamp(m.rock.at * 0.03, -0.06, 0.06) - g.side * held * 0.025 + (g.light === "buzzes" ? 0.006 * Math.sin(m.clock * 77) : 0);
  }
}
