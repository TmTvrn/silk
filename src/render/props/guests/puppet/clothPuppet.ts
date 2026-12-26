/** The cloth on the loom, coming across stitch by stitch. It is under tension, so it hardly hangs at all until it has been cut. */
import * as THREE from "three";
import { WARPS } from "../../../../../assets/puppets/cloth.js";
import { clamp01, lerp } from "../../../../shared/math.ts";
import { ARENA } from "../../../../sim/tuning.ts";
import type { Cloth } from "../../../../sim/types.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Senses } from "../../senses.ts";
import { cutAt, gape, HEM, LIFTS, PUCKERS, TOP } from "../draw/cutting.ts";
import { edgeOf, pattern, throwOf } from "../draw/cloth.ts";
import type { GuestMind } from "../mind.ts";
import { Drape, scrapOf } from "./drape.ts";
import type { GuestPuppet } from "./guestPuppets.ts";
import { fallen } from "./halves.ts";

const W = ARENA.HALF_WIDTH;
const K = 100 / 117.65;
const STITCHES = 100;
const ROWS = Array.from({ length: 14 }, (_, i) => i / 13);

export class ClothPuppet implements GuestPuppet<"cloth"> {
  readonly root: THREE.Group;
  private readonly halves: readonly { side: -1 | 1; cloth: Drape }[];
  private readonly warps: readonly THREE.Object3D[];
  private readonly reed: THREE.Object3D;
  private readonly shuttle: THREE.Object3D;
  private readonly cogs: readonly THREE.Object3D[];

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    const scrap = scrapOf(root, "stuff");
    const dye = (u: number, v: number): ReturnType<typeof pattern> => pattern(lerp(-W, W, u), v);
    this.halves = ([-1, 1] as const).map((side) => ({ side, cloth: new Drape(scrap, STITCHES, ROWS, dye, [2 * W, TOP - HEM], 1.6) }));
    this.warps = Array.from({ length: WARPS }, (_, i) => joint(bones, `warp${i}`));
    this.reed = joint(bones, "reed");
    this.shuttle = joint(bones, "shuttle");
    this.cogs = [joint(bones, "cogL"), joint(bones, "cogR")];
    joint(bones, "beamL").position.x = -W * K;
    joint(bones, "beamR").position.x = W * K;
  }

  pose(g: Cloth, m: GuestMind, now: Senses): void {
    const { cogs, halves, reed, shuttle, warps } = this;
    const { left } = m;
    const t = m.clock;
    this.root.position.set(0, g.y, 0);
    const cut = clamp01(g.cut);
    const cx = cutAt(g, m, now);
    const edge = edgeOf(g);
    const works = g.started && g.woven < 1 && left === 0;
    // The reed beats up each new thread: back a little, and home hard.
    const beat = works ? Math.max(0, Math.sin(t * 30)) ** 3 : 0;
    const under = now.youY < g.y ? clamp01(1 - (g.y - 1 - now.youY) / 1.1) : 0;
    const bump = Math.exp(-m.since.bumped * 5) * Math.cos(m.since.bumped * 18);
    const saw = g.cut > 0 && left === 0 ? now.taut : 0;
    const give = (x: number): number =>
      (0.45 * bump + 0.12 * under) * Math.exp(-((x - now.youX) ** 2) / 3) + saw * 0.16 * Math.exp(-((x - cx) ** 2) / 3) + 0.03 * Math.sin(t * 2.2 + x * 0.7) * now.sway;

    for (const { cloth, side } of halves) cloth.lay((u, v, out) => {
      const stitch = Math.min(g.x1, Math.max(g.x0, lerp(-W, W, u)));
      const x = side < 0 ? Math.min(stitch, cx) : Math.max(stitch, cx);
      if (left > 0) return void fallen(x, v, side, left, 0, out);
      const open = gape(cut, v);
      const near = Math.exp(-Math.abs(x - cx) / PUCKERS);
      // It draws in a little between the rollers, as cloth does on any loom.
      const waist = 1 - 0.1 * Math.sin((Math.PI * (x + W)) / (2 * W));
      out.set(
        x + side * open * near,
        lerp(TOP, HEM, 0.5 + (v - 0.5) * waist) + give(x) + open * near * LIFTS,
        0.12 * Math.sin(x * 1.1 + t * 1.4) + 0.05 * Math.sin(x * 15.7) + 0.9 * open * near
      );
    });

    // What is still only warp, from the edge of the cloth to the far wall. It is there before anything begins.
    warps.forEach((warp, i) => {
      const y = lerp(HEM, TOP, (i + 0.5) / WARPS) * 0.94;
      const far = -g.side * W;
      const from = g.started ? edge : g.side * W;
      warp.visible = left === 0 && Math.abs(far - from) > 0.1;
      const hum = works ? 0.03 * Math.sin(t * 60 + i * 2) : 0;
      warp.position.set(((from + far) / 2) * K, (y + hum) * K, -0.1);
      warp.scale.x = Math.abs(far - from);
    });

    reed.visible = left === 0 && g.woven < 1;
    reed.position.set((edge - g.side * (0.16 + 0.22 * (1 - beat) * (works ? 1 : 0))) * K, 0, 0.12);
    reed.rotation.z = works ? g.side * 0.03 * Math.sin(t * 30) : 0;
    shuttle.visible = left < 0.9;
    if (left > 0) {
      // Out of a job, and out of its groove.
      shuttle.position.set((edge - g.side * (0.6 + left)) * K, (4 * left - 26 * left * left) * K, 0.5);
      shuttle.rotation.z = left * 9;
    } else {
      const fly = works ? throwOf(m) : g.woven >= 1 ? -1 : 0.35 * Math.sin(t * 1.6);
      shuttle.position.set((edge - g.side * (g.woven >= 1 ? 0.2 : 0.72)) * K, fly * 1.0 * K, 0.4);
      // It turns to look where it is going, and leans into it. Waiting, it shivers.
      const way = works ? Math.cos(t * 15) : 1;
      shuttle.rotation.z = works ? 0.16 * g.side * way : 0.05 * Math.sin(t * 34) * m.alert;
      shuttle.scale.set(1.4 * (1 - 0.12 * Math.abs(way)), 1.4 * Math.sign(way || 1) * (1 + 0.14 * Math.abs(way)), 1.4);
    }
    for (const cog of cogs) cog.rotation.z = (g.woven * 14 + left * 20 + bump * 0.1) * g.side;
  }
}
