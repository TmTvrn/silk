import { damp } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Frame } from "../../props/frame.ts";
import type { Watch } from "../watch.ts";
import type { Walker } from "./walker.ts";

/** What they carry about, and what it says about the floor they carry it on. */
export type Load = "linen" | "wing" | "leaf" | "spoon" | "blanket" | "bobbin" | "egg" | "coal";

/** Those there is a model of. The rest are drawn, whoever has them. */
export type Modelled = Exclude<Load, "coal">;
export const isModelled = (load: Load): load is Modelled => load !== "coal";

const LEAF: Rgb = [0.2, 0.22, 0.12];
const [ZINC, COAL]: [Rgb, Rgb] = [[0.15, 0.16, 0.17], [0.035, 0.035, 0.045]];
const EMBER: Rgb = [1, 0.46, 0.17];
const at = new Frame();

/** Something on a walker's back. It is late round every corner. */
export class Cargo {
  readonly load: Load;
  private lean = 0;

  constructor(load: Load) {
    this.load = load;
  }

  update(who: Walker, w: Watch): void {
    this.lean += this.late(who) * damp(5, w.dt);
  }

  /** How far behind whoever has it it is, in radians. */
  late(who: Walker): number {
    return Math.atan2(Math.sin(who.heading - this.lean), Math.cos(who.heading - this.lean));
  }

  draw(s: ShapeBatch, w: Watch, who: Walker): void {
    if (!who.out) return;
    const k = who.size;
    const a = who.seen;
    const jog = Math.sin(who.walked * 7.5) * 0.05;
    at.set(who.x, who.y, this.lean + jog, k);
    switch (this.load) {
      case "linen":
        for (let i = 0; i < 3; i++) {
          at.limb(s, -0.42, -0.5 + i * 0.26, 0.42, -0.52 + i * 0.26 + jog, 0.14 * k, 0.14 * k, w.silk, 0.3, 0, 0, a);
          at.line(s, -0.44, -0.6 + i * 0.26, 0.44, -0.62 + i * 0.26, 0.022 * k, 0.022 * k, w.dusk, a * 0.8);
        }
        return;
      case "wing": {
        // Bigger than whoever has it, and it catches the air.
        const lift = 0.5 + jog * 2;
        s.wing(at.X(-0.1, -0.35), at.Y(-0.1, -0.35), at.X(lift, 2) - at.x, at.Y(lift, 2) - at.y, at.X(1.7, -0.3) - at.x, at.Y(1.7, -0.3) - at.y, false, 0.3, jog * 3, 2, w.silk, a);
        return;
      }
      case "leaf":
        at.limb(s, -0.7, -0.5, 0.35, 0.2, 0.1 * k, 0.46 * k, LEAF, 0.4, 0, 0, a);
        at.limb(s, 0.35, 0.2, 1.05, 0.62, 0.46 * k, 0.03 * k, LEAF, 0.4, 0, 0, a);
        at.line(s, -0.8, -0.56, 1, 0.6, 0.03 * k, 0.015 * k, w.dusk, a);
        return;
      case "spoon":
        at.limb(s, -0.9, -0.2, 0.5, -0.1, 0.05 * k, 0.05 * k, w.dusk, 0.9, 0.8, 0, a);
        at.limb(s, 0.62, -0.1, 0.95, -0.07, 0.22 * k, 0.19 * k, w.dusk, 1, 1, 0, a);
        return;
      case "blanket":
        // It is much too long for it.
        for (let i = 0; i < 4; i++) {
          const u = Math.sin(who.walked * 2.2 - i * 0.9) * 0.1 * i;
          const next = Math.sin(who.walked * 2.2 - i * 0.9 - 0.9) * 0.1 * (i + 1);
          at.limb(s, u, -0.2 - i * 0.55, next, -0.75 - i * 0.55, (0.34 - i * 0.03) * k, (0.31 - i * 0.05) * k, w.silk, 0.3, 0, 0, a);
        }
        return;
      case "bobbin":
        s.spool(at.X(-0.55, -0.35), at.Y(-0.55, -0.35), at.X(0.55, -0.35), at.Y(0.55, -0.35), 0.42 * k, w.silk, who.walked * 0.2, 0, 0.1, 0);
        return;
      case "egg":
        at.limb(s, 0, -0.42, 0, -0.2, 0.36 * k, 0.3 * k, w.silk, 0.5, 0.2, 0, a);
        return;
      case "coal":
        // A bucket hangs straight down, whoever has it and wherever they are going.
        at.set(who.x + Math.sin(this.lean) * -0.5 * k, who.y - 0.05 * k, jog * 2.4, k);
        for (const o of [-0.3, 0.3]) at.line(s, 0, 0.62, o, 0.22, 0.022 * k, 0.022 * k, w.dusk, a);
        at.limb(s, -0.13, 0.26, 0.15, 0.27, 0.15 * k, 0.13 * k, COAL, 1.3, 0.9, 0, a);
        // Still alight: it is to get the next one going.
        s.glow(at.X(0, 0.3), at.Y(0, 0.3), 1.5 * k, EMBER, 0.24 * a);
        for (const o of [-0.1, 0.11]) at.ball(s, o, 0.33 - Math.abs(o), 0.075, EMBER, 0, 0, 0.8 + 0.25 * Math.sin(w.time * 3 + who.x + o * 20) * w.calm, a);
        at.limb(s, 0, 0.12, 0, -0.16, 0.31 * k, 0.22 * k, ZINC, 1, 0.7, 0, a);
        at.line(s, -0.3, 0.2, 0.3, 0.2, 0.035 * k, 0.035 * k, w.silk, 0.5 * a);
    }
  }
}
