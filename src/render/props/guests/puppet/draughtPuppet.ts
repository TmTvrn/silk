/** The north wind, in copper. He takes his work seriously: he looks for you, fills his cheeks, and blows harder when you let go. */
import type * as THREE from "three";
import { LINKS, RAGS } from "../../../../../assets/puppets/draught.js";
import { ARENA } from "../../../../sim/tuning.ts";
import type { Draught } from "../../../../sim/types.ts";
import { clamp, damp, wrap } from "../../../../shared/math.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Senses } from "../../senses.ts";
import { puffOf } from "../draw/draught.ts";
import type { GuestMind } from "../mind.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

const K = 100 / 117.65;
/** Than he was modelled: he is a long way to one side, and has to be seen from the other. */
const LARGER = 1.22;

export class DraughtPuppet implements GuestPuppet<"draught"> {
  readonly root: THREE.Group;
  private readonly size: number;
  private readonly face: Readonly<Record<"head" | "brow" | "pupil" | "lid" | "cheek" | "lips", THREE.Object3D>>;
  private readonly curls: readonly THREE.Object3D[];
  private readonly rags: readonly (readonly THREE.Object3D[])[];
  private puff = 0.6;

  constructor(root: THREE.Group) {
    this.root = root;
    this.size = root.scale.x * LARGER;
    const bones = bonesOf(root);
    const of = (name: string): THREE.Object3D => joint(bones, name);
    this.face = { head: of("head"), brow: of("brow"), pupil: of("pupil"), lid: of("lid"), cheek: of("cheek"), lips: of("lips") };
    this.curls = [...Array.from({ length: 7 }, (_, i) => of(`curl${i}`)), ...Array.from({ length: 4 }, (_, i) => of(`beard${i}`))];
    this.rags = Array.from({ length: RAGS }, (_, i) => Array.from({ length: LINKS }, (_, j) => of(`rag${i}${j}`)));
  }

  pose(g: Draught, m: GuestMind, now: Senses): void {
    const { curls, face, rags, root, size } = this;
    const { head, brow, cheek, lid, lips, pupil } = face;
    const t = m.clock;
    const want = puffOf(g, m, now);
    this.puff += (want - this.puff) * damp(want > this.puff ? 9 : 3, now.dt);
    const hard = (this.puff - 0.6) / 0.4;
    // He has to take another breath now and then, and does it quickly, through the nose, so that the wind never drops.
    const round = wrap(t, 3.4);
    const breath = round < 0.45 ? Math.sin((round / 0.45) * Math.PI) : 0;
    const flutter = Math.sin(t * 31) * 0.5 + Math.sin(t * 47) * 0.5;

    // Let into the wall on his own side, looking across. He is turned over whole, so that he is the same man.
    root.position.set(g.side * (ARENA.HALF_WIDTH + 0.15), g.y, -0.6);
    root.scale.set(-g.side * size, size, size);
    const [dx, dy] = [Math.max(1, -g.side * (now.youX - g.side * ARENA.HALF_WIDTH)), now.youY - g.y];
    const look = clamp(Math.atan2(dy, dx), -0.8, 0.8);

    head.position.x = -0.34 - 0.13 * breath + 0.1 * hard;
    head.rotation.z = look * 0.24 * m.alert + breath * 0.12 - hard * 0.04 + flutter * 0.006 * now.sway;
    head.scale.set(1 + 0.03 * breath, 1 + 0.03 * breath - 0.02 * hard, 1);
    const full = 0.92 + 0.3 * breath + 0.24 * hard + 0.035 * flutter * (0.4 + hard);
    cheek.scale.set(full, full * (1 + 0.04 * flutter), full * 1.1);
    lips.scale.set(1 + 0.16 * hard - 0.25 * breath, 0.9 + 0.22 * hard - 0.3 * breath + 0.05 * flutter, 1);
    brow.position.y = (62 / 117.65) - 14 / 117.65 + 0.06 * breath - 0.05 * hard;
    brow.rotation.z = -0.16 * hard + 0.14 * breath + 0.03 * Math.sin(t * 0.9);
    pupil.rotation.set(-look * 0.55, 0.5 - 0.35 * hard, 0);
    const blink = wrap(t, 4.7) < 0.14 ? 1 : 0;
    lid.scale.y = blink ? 1.9 : 0.55 + 0.35 * hard - 0.3 * breath;
    lid.rotation.z = -0.25 * hard;

    curls.forEach((curl, i) => {
      curl.rotation.z = (0.09 + 0.07 * hard) * Math.sin(t * (5 + (i % 3)) - i * 0.9) * now.sway + 0.1 * hard;
    });
    // The rags know the wind better than anybody.
    rags.forEach((rag, i) => {
      const slack = 1 - 0.5 * hard;
      rag.forEach((link, j) => {
        if (j === 0) link.position.set((84 / 100) * K, (-0.36 + (i - 1) * 0.17) * K, (0.36 + i * 0.06) * K);
        link.rotation.z = (j === 0 ? (i - 1) * 0.4 - 0.1 * slack : -(i - 1) * 0.05) + 0.3 * Math.sin(t * (15 + 5 * hard) - j * 1.15 + i * 2.1) * (0.35 + j * 0.1) * now.sway;
      });
    });
  }
}
