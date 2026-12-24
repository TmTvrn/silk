/** The ones you have had off her, on their way down the shaft. */
import { retain } from "../../../shared/lists.ts";
import { distance } from "../../../shared/math.ts";
import { ARENA } from "../../../sim/tuning.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Bead } from "../../engine/verlet.ts";
import { coast } from "../../engine/verlet.ts";
import { GOLD } from "../../palette.ts";
import { bonesOf, sideOf } from "../anatomy.ts";
import { drawLeg } from "./drawLeg.ts";
import type { Leg } from "./leg.ts";
import { newLeg } from "./leg.ts";

interface Severed {
  joints: Bead[];
  /** How long each bone is, and which way each pair of them still wants to shut. */
  bones: readonly number[];
  side: number;
  index: number;
  /** The same thing, as something to draw. */
  leg: Leg;
  age: number;
}

const WALL = ARENA.HALF_WIDTH - 0.1;

export class SeveredLegs {
  private items: Severed[] = [];

  /** `dx` is which way the blow went. */
  add(leg: Leg, i: number, dx: number): void {
    const joints = [leg.hip, leg.knee, leg.ankle, [leg.x, leg.y] as const];
    const out = sideOf(i);
    const { femur, tibia, tarsus } = bonesOf(i);
    this.items.push({
      bones: [femur, tibia, tarsus], side: out, index: i, leg: { ...newLeg(i), bulge: leg.bulge },
      joints: joints.map(([x, y], k) => ({ x, y, px: x - (out * (5 + k * 2.4) + dx * 6) / 120, py: y - (13 - k * 5) / 120 })),
      age: 0
    });
  }

  update(dt: number): void {
    const steps = Math.max(1, Math.round(dt * 120));
    for (const leg of this.items) {
      leg.age += dt;
      for (let k = 0; k < steps; k++) step(leg);
    }
    retain(this.items, (l) => l.age < 4 && l.joints.some((p) => p.y > -24));
  }

  /** Whether this one is on its way down. */
  has(i: number): boolean {
    return this.items.some((l) => l.index === i);
  }

  /** `bare` when the puppet has drawn the legs, and only what is in them is left to do. */
  draw(s: ShapeBatch, low: Rgb, bare: boolean): void {
    for (const { joints, leg, side, index, age } of this.items) {
      const [a, b, c, d] = joints as [Bead, Bead, Bead, Bead];
      const glow = Math.max(0, 1 - age * 0.7);
      leg.hip = [a.x, a.y];
      leg.knee = [b.x, b.y];
      leg.ankle = [c.x, c.y];
      leg.x = d.x;
      leg.y = d.y;
      if (!bare) drawLeg(s, leg, { claw: 0, side, size: 1, low, index });
      if (glow <= 0) continue;
      // Torn off, not sawn: splinters, with the light still in them.
      const long = distance(a.x - b.x, a.y - b.y) || 1;
      const ux = (a.x - b.x) / long;
      const uy = (a.y - b.y) / long;
      for (let i = 0; i < 4; i++) {
        const o = (i - 1.5) * 0.09;
        const far = 0.02 + 0.34 * Math.abs(Math.sin(i * 4.1 + index));
        s.line(a.x - uy * o - ux * 0.1, a.y + ux * o - uy * 0.1, a.x - uy * o * 0.8 + ux * far, a.y + ux * o * 0.8 + uy * far, 0.07, 0, GOLD, glow * 1.5, 0.6);
      }
      s.glow(a.x, a.y, 1.3, GOLD, glow * 0.7);
    }
  }
}

function step({ joints, bones, age }: Severed): void {
  for (const p of joints) {
    const vx = coast(p, 0.998, 34 / 14400);
    if (Math.abs(p.x) > WALL) {
      p.x = Math.sign(p.x) * WALL;
      p.px = p.x + vx * 0.4;
    }
  }
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < bones.length; j++) join(joints[j] as Bead, joints[j + 1] as Bead, bones[j] as number, 1);
    // A spider's leg shuts when there is nobody to hold it open.
    join(joints[0] as Bead, joints[2] as Bead, (bones[0] as number) * (1.8 - 0.9 * Math.min(1, age * 1.3)), 0.012);
  }
}

/** Pulls two joints toward being this far apart. */
function join(a: Bead, b: Bead, apart: number, stiff: number): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = distance(dx, dy) || 1;
  const e = ((d - apart) / d) * 0.5 * stiff;
  a.x += dx * e;
  a.y += dy * e;
  b.x -= dx * e;
  b.y -= dy * e;
}
