/** Into the next skin, and out of the last. */
import { damp, lerp } from "../../shared/math.ts";
import type { Larva } from "../../sim/types.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import type { Pose, Skin } from "./anatomy.ts";
import { OPENS, SKINS, shedding } from "./anatomy.ts";
import { Husk } from "./husk.ts";

export class Growth {
  /** What it is wearing: between two of them for a moment, while it fills the new one. */
  skin: Skin = SKINS[0] as Skin;
  instar = 0;
  private husk: Husk | null = null;

  /** Whether the last one is still about. */
  get trailing(): boolean {
    return this.husk !== null;
  }
  clear(): void {
    this.husk = null;
  }

  /** Until the old skin splits you are still the old size. `pose` is what is in it. */
  update(l: Larva, pose: Pose, dt: number): void {
    const shed = shedding(l);
    const instar = shed < OPENS ? Math.max(0, l.instar - 1) : l.instar;
    if (instar !== this.instar && shed >= OPENS && shed < 1) this.husk = new Husk(pose);
    this.instar = instar;
    const from = this.skin;
    const to = SKINS[instar] as Skin;
    if (from !== to) {
      const k = damp(shed < 1 ? 4 : 30, dt);
      this.skin = Math.abs(from.gap - to.gap) + Math.abs(from.fat - to.fat) < 1e-4 ? to : {
        gap: lerp(from.gap, to.gap, k), fat: lerp(from.fat, to.fat, k), head: lerp(from.head, to.head, k),
        tint: mix3(from.tint, to.tint, k), dusk: mix3(from.dusk, to.dusk, k)
      };
    }
    if (this.husk && !this.husk.step(shed, pose.segments, dt)) this.husk = null;
  }

  drawHusk(s: ShapeBatch, shed: number): void {
    this.husk?.draw(s, shed);
  }
}
