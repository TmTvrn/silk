/** The washing. It hangs from its pegs, fills with the air that comes up the shaft, gives where your head is, and comes apart where your line is. */
import * as THREE from "three";
import { PEGS, ROPES } from "../../../../../assets/puppets/sheet.js";
import { clamp01, lerp } from "../../../../shared/math.ts";
import { ARENA } from "../../../../sim/tuning.ts";
import type { Sheet } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Senses } from "../../senses.ts";
import { cutAt, gape, HEM, LIFTS, PUCKERS, TOP } from "../draw/cutting.ts";
import type { GuestMind } from "../mind.ts";
import { Drape, scrapOf } from "./drape.ts";
import type { GuestPuppet } from "./guestPuppets.ts";
import { fallen } from "./halves.ts";

const W = ARENA.HALF_WIDTH;
/** From a hundred pixels to a unit, to a unit. */
const K = 100 / 117.65;
const ROWS = [0, 0.05, 0.07, 0.18, 0.3, 0.42, 0.54, 0.66, 0.74, 0.75, 0.8, 0.81, 0.84, 0.85, 0.91, 0.92, 1] as const;
const LINEN: Rgb = [1, 1, 1];
const STRIPE: Rgb = [0.2, 0.32, 0.62];
const SEAM: Rgb = [0.72, 0.74, 0.8];
/** The hotel's own: a wide blue stripe and a narrow one. */
const dyed = (_u: number, v: number): Rgb => ((v > 0.75 && v < 0.8) || (v > 0.85 && v < 0.91) ? STRIPE : (v > 0.05 && v < 0.07) || (v > 0.74 && v < 0.75) ? SEAM : LINEN);
const at = new THREE.Vector3();

export class SheetPuppet implements GuestPuppet<"sheet"> {
  readonly root: THREE.Group;
  private readonly halves: readonly { side: -1 | 1; cloth: Drape }[];
  private readonly pegs: readonly THREE.Object3D[];
  private readonly ropes: readonly THREE.Object3D[];
  private readonly wheels: readonly THREE.Object3D[];
  /** What is sewn on: where along it, and how far down. */
  private readonly sewn: readonly (readonly [bone: THREE.Object3D, x: number, v: number])[];

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    const scrap = scrapOf(root, "linen");
    this.halves = ([-1, 1] as const).map((side) => ({ side, cloth: new Drape(scrap, 56, ROWS, dyed, [2 * W, TOP - HEM], 2.2) }));
    this.pegs = Array.from({ length: PEGS }, (_, i) => joint(bones, `peg${i}`));
    this.ropes = Array.from({ length: ROPES }, (_, i) => joint(bones, `rope${i}`));
    this.wheels = [joint(bones, "wheelL"), joint(bones, "wheelR")];
    for (const [name, side] of [["hookL", -1], ["hookR", 1]] as const) joint(bones, name).position.set(side * W * K, TOP * K, 0);
    this.sewn = [[joint(bones, "mark"), 4.6, 0.42], [joint(bones, "darn0"), -5.2, 0.36], [joint(bones, "darn1"), 0.9, 0.5]];
  }

  pose(g: Sheet, m: GuestMind, now: Senses): void {
    const { halves, pegs, ropes, sewn, wheels } = this;
    const { left } = m;
    this.root.position.set(0, g.y, 0);
    const cut = clamp01(g.cut);
    const cx = cutAt(g, m, now);
    const [x0, x1] = [g.x0, g.x1];
    const between = (x1 - x0) / (PEGS - 1);
    const t = m.clock;
    const { sway } = now;
    // The air fills it, lets it down, and thinks again.
    const breath = (0.55 + 0.45 * Math.sin(t * 0.7 + Math.sin(t * 0.31) * 2)) * sway;
    const under = now.youY < g.y ? clamp01(1 - (g.y - 1 - now.youY) / 1.1) : 0;
    const bump = Math.exp(-m.since.bumped * 4) * Math.cos(m.since.bumped * 13);
    const saw = g.cut > 0 && left === 0 ? now.taut : 0;

    /** The line itself: it gives in the middle, and wherever anything pulls at it. */
    const line = (x: number): number => {
      const u = (x - x0) / (x1 - x0);
      return TOP - 0.34 * 4 * u * (1 - u) + 0.05 * Math.sin(t * 1.3 + x * 0.4) * sway + (0.55 * bump + 0.16 * under) * Math.exp(-((x - now.youX) ** 2) / 7) + saw * 0.2 * Math.exp(-((x - cx) ** 2) / 3);
    };
    const hang = (x: number, v: number, side: -1 | 1, out: THREE.Vector3): void => {
      if (left > 0) return void fallen(x, v, side, left, 0, out);
      const k = Math.abs(Math.sin((Math.PI * (x - x0)) / between));
      const swag = 0.2 * k * (1 - v * 0.7);
      const wave = Math.sin(x * 0.75 - t * 2.1) + 0.5 * Math.sin(x * 1.7 - t * 3.3 + 1);
      const head = (0.75 * bump + 0.5 * under) * Math.exp(-((x - now.youX) ** 2) / 1.6) * v;
      const open = gape(cut, v);
      const near = Math.exp(-Math.abs(x - cx) / PUCKERS);
      out.set(
        x + side * open * near + 0.1 * wave * v * breath,
        line(x) - swag - v * (TOP - HEM) * (0.96 - 0.1 * breath * (0.5 + 0.5 * Math.sin(x * 0.5 + t))) + 0.2 * wave * v * breath + head + open * near * LIFTS,
        // The folds run down from the pegs, and what is between them bellies out.
        0.34 * Math.cos((2 * Math.PI * (x - x0)) / between) * (1 - 0.55 * v) + 0.3 * wave * v * (0.4 + breath) + 0.14 * Math.sin(x * 5.1 + v * 2.2) * (0.25 + v) + 1.1 * open * near
      );
    };
    for (const { cloth, side } of halves) cloth.lay((u, v, out) => {
      const x = lerp(x0, x1, u);
      hang(side < 0 ? Math.min(x, cx) : Math.max(x, cx), v, side, out);
    });
    const half = (x: number): -1 | 1 => (x < cx ? -1 : 1);

    pegs.forEach((peg, i) => {
      const x = x0 + between * i;
      hang(x, 0, half(x), at);
      peg.position.set(at.x * K, at.y * K, 0.05);
      // They look up at what is going on, and hold on tighter the nearer it is.
      const near = Math.exp(-Math.abs(x - cx) / 3) * (saw > 0 ? 1 : 0);
      peg.rotation.z = 0.08 * Math.sin(i * 5.3) + 0.05 * Math.sin(t * 1.4 + i) * sway + near * Math.sin(t * 38 + i) * 0.14 + (left > 0 ? Math.sin(left * 11 + i) * 0.8 : 0);
    });
    ropes.forEach((rope, i) => {
      const [a, b] = [lerp(x0, x1, i / ROPES), lerp(x0, x1, (i + 1) / ROPES)];
      hang(a, 0, half((a + b) / 2), at);
      let [ax, ay] = [at.x, at.y];
      hang(b, 0, half((a + b) / 2), at);
      if (left === 0) [ax, ay, at.x, at.y] = [a, line(a), b, line(b)];
      rope.position.set(((ax + at.x) / 2) * K, ((ay + at.y) / 2) * K, 0);
      rope.rotation.z = Math.atan2(at.y - ay, at.x - ax);
      rope.scale.x = Math.hypot(at.x - ax, at.y - ay) * 1.04;
    });
    for (const [bone, x, v] of sewn) {
      hang(x, v, half(x), at);
      const [px, py] = [at.x, at.y];
      hang(x + 0.4, v, half(x + 0.4), at);
      bone.position.set(px * K, py * K, (at.z + 0.35) * K);
      bone.rotation.z = left > 0 ? Math.atan2(at.y - py, at.x - px) : (at.y - py) * 0.8;
      bone.visible = left < 0.7 && Math.abs(x - cx) > gape(cut, v) * 1.6 + (g.cut > 0 ? 0.5 : -1);
    }
    for (const wheel of wheels) wheel.rotation.z = 0.3 * Math.sin(t * 0.7) * sway + bump * 0.6 + left * 14;
  }
}
