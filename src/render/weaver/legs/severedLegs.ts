/** The ones you have had off her, on their way down the shaft. */
import { retain } from "../../../shared/lists.ts";
import { distance } from "../../../shared/math.ts";
import { ARENA } from "../../../sim/tuning.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Bead } from "../../engine/verlet.ts";
import { coast } from "../../engine/verlet.ts";
import { GOLD } from "../../palette.ts";
import { FEMUR, TARSUS, TIBIA } from "../anatomy.ts";
import { drawLeg } from "./drawLeg.ts";
import type { Leg } from "./leg.ts";

interface Severed {
  joints: Bead[];
  age: number;
}

const BONES = [FEMUR, TIBIA, TARSUS] as const;
const WALL = ARENA.HALF_WIDTH - 0.1;

export class SeveredLegs {
  private items: Severed[] = [];

  /** `dx` is which way the blow went. */
  add(leg: Leg, out: number, dx: number): void {
    const joints = [leg.hip, leg.knee, leg.ankle, [leg.x, leg.y] as const];
    this.items.push({
      joints: joints.map(([x, y], k) => ({ x, y, px: x - (out * (5 + k * 2.4) + dx * 6) / 120, py: y - (13 - k * 5) / 120 })),
      age: 0
    });
  }

  update(dt: number): void {
    const steps = Math.max(1, Math.round(dt * 120));
    for (const leg of this.items) {
      leg.age += dt;
      for (let k = 0; k < steps; k++) step(leg.joints);
    }
    retain(this.items, (l) => l.age < 4 && l.joints.some((p) => p.y > -24));
  }

  draw(s: ShapeBatch): void {
    for (const leg of this.items) {
      const [a, b, c, d] = leg.joints as [Bead, Bead, Bead, Bead];
      const glow = Math.max(0, 1 - leg.age * 0.7);
      drawLeg(s, [a.x, a.y], [b.x, b.y], [c.x, c.y], d.x, d.y, { hurt: 0, flash: 0, claw: 0, side: 1, size: 1, grip: 0, rope: false });
      s.ball(a.x, a.y, 0.28, GOLD, 0, 0, glow * 1.5);
      s.glow(a.x, a.y, 1.3, GOLD, glow * 0.7);
    }
  }
}

function step(joints: readonly Bead[]): void {
  for (const p of joints) {
    const vx = coast(p, 0.998, 34 / 14400);
    if (Math.abs(p.x) > WALL) {
      p.x = Math.sign(p.x) * WALL;
      p.px = p.x + vx * 0.4;
    }
  }
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < BONES.length; j++) {
      const a = joints[j] as Bead;
      const b = joints[j + 1] as Bead;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = distance(dx, dy) || 1;
      const e = ((d - (BONES[j] as number)) / d) * 0.5;
      a.x += dx * e;
      a.y += dy * e;
      b.x -= dx * e;
      b.y -= dy * e;
    }
  }
}
