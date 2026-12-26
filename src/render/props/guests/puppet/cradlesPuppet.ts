/** The dormitory's cradles, every one on its own cord. A soft throw parts them as you would a bead curtain. */
import type * as THREE from "three";
import type { Cradles } from "../../../../sim/types.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { GuestMind } from "../mind.ts";
import { cradleAt, CRADLES, wokenBy } from "../cradling.ts";
import type { GuestPuppet } from "./guestPuppets.ts";
import { blink, LIFE } from "./posing.ts";

/** The one who never sleeps. */
const AWAKE = 5;

export class CradlesPuppet implements GuestPuppet<"cradles"> {
  readonly root: THREE.Group;
  private readonly all;

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    const get = (n: string): THREE.Object3D => joint(bones, n);
    this.all = Array.from({ length: CRADLES }, (_, i) => ({ cradle: get(`c${i}`), baby: get(`b${i}`), cord: get(`cord${i}`), eyes: [get(`eye${i}L`), get(`eye${i}R`)], lashes: [get(`shut${i}L`), get(`shut${i}R`)] }));
    root.scale.setScalar(LIFE);
  }

  pose(g: Cradles, m: GuestMind): void {
    const { clock: t } = m;
    const woken = wokenBy(m);
    this.root.position.set(0, g.y, 0);
    this.all.forEach(({ baby, cord, cradle, eyes, lashes }, i) => {
      const { back, size, turn, x, y } = cradleAt(g, m, i);
      cradle.position.set(x / LIFE, y / LIFE, back / LIFE);
      cradle.rotation.z = turn;
      cradle.scale.setScalar(size);
      // Its cord goes up to the ceiling, whatever the cradle does.
      cord.rotation.z = -turn + (x - g.x0 - ((i + 0.5) * (g.x1 - g.x0)) / CRADLES) / 24;
      cord.visible = m.left === 0;
      const open = (i === AWAKE || woken > (i * 7 % CRADLES) * 0.05) && blink(t + i, 3.1) < 0.4;
      for (const o of eyes) o.visible = open;
      for (const o of lashes) o.visible = !open;
      const up = woken > 0 ? 0.14 * Math.min(1, woken * 8) : 0;
      baby.position.set(0.26 / LIFE, (0.18 + 0.03 * Math.sin(t * 1.8 + i * 1.7) + up) / LIFE, 0.1 / LIFE);
      baby.rotation.z = 0.08 * Math.sin(t * 0.9 + i) - turn * 0.5;
      baby.rotation.y = i === AWAKE ? 0.6 * Math.sin(t * 0.8) : 0;
    });
  }
}
