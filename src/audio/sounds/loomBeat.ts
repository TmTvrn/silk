/**
 * The loom in the last but one room. Between one fall of the batten and the next
 * the treadles go, evenly, and then three times quicker and higher as it comes
 * round: so you can count it with your eyes on something else.
 */
import type { Sim } from "../../sim/sim.ts";
import { beatLength, isLast } from "../../sim/weaver/last.ts";
import type { Sounds } from "./sounds.ts";

/** Seconds from one tread to the next. The band keeps to it as well. */
export const PULSE = 0.525;
/** Seconds before each beat at which something is heard of it coming. */
const GATHERS = [0.6, 0.38, 0.19] as const;
/** The warp, as the treadles lift it. D minor, and never the same end up. */
const WARP = [0, 7, 3, 12, 7, 10] as const;

export class LoomBeat {
  private readonly s: Sounds;
  private left = 0;
  private count = 0;

  constructor(s: Sounds) {
    this.s = s;
  }

  update(sim: Sim, heard: boolean): void {
    const { mode } = sim.weaver;
    const going = heard && isLast(sim) && sim.plan.last === "loom" && (mode === "works" || mode === "reaches");
    const was = this.left;
    const left = going ? beatLength(sim) - sim.last.since : 0;
    this.left = left;
    if (!going || was <= 0 || left > was) return;
    const passed = (at: number): boolean => was > at && left <= at;
    GATHERS.forEach((at, i) => {
      if (!passed(at)) return;
      this.s.tone("triangle", 520 + i * 170, 400 + i * 150, 0.05, 0.3 + i * 0.08, { wet: 0.2 });
      this.s.hiss("bandpass", 1500 + i * 600, 1200, 6, 0.025, 0.5, { attack: 0.001, wet: 0.2 });
    });
    if (left < GATHERS[0] + 0.2) return;
    const n = Math.floor(left / PULSE);
    if (n === Math.floor(was / PULSE)) return;
    const side = this.count % 2 ? 0.45 : -0.45;
    this.s.hiss("bandpass", 620, 420, 5, 0.05, 0.3, { attack: 0.002, wet: 0.3, pan: side });
    this.s.pluck(WARP[this.count++ % WARP.length] ?? 0, 0.2, 1500, { wet: 0.3 });
  }
}
