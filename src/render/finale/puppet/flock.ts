/** Everyone you have let out: the one trying its wings beside you now, and all of them at the end. */
import { clamp, clamp01, vary } from "../../../shared/math.ts";
import type { FreedMoths } from "../../effects/freedMoths.ts";
import type { Rgb } from "../../engine/colour.ts";
import { Moths } from "../../props/cocoons/puppet/moths.ts";
import type { Cast } from "../../stage/cast.ts";
import type { Stage } from "../../stage/stage.ts";
import type { Company, Now } from "../../stage/troupe.ts";
import type { FinaleView } from "../finaleView.ts";
import { aloft } from "../morning.ts";

/** By lamplight, wet and dry. */
const WET: Rgb = [0.72, 0.64, 0.55];
const DRY: Rgb = [1.12, 1.06, 0.98];
/** With the sun behind them, near and far. */
const NEAR: Rgb = [0.68, 0.41, 0.2];
const FAR: Rgb = [0.58, 0.38, 0.23];

export class Flock implements Company {
  private readonly moths: Moths;
  private readonly freed: FreedMoths;
  private readonly finale: FinaleView;

  static async hire(stage: Stage, cast: Cast, freed: FreedMoths, finale: FinaleView): Promise<Flock> {
    const moths = await Moths.hire(cast, stage.at("air").world);
    await stage.rehearse(moths.model);
    return new Flock(moths, freed, finale);
  }
  private constructor(moths: Moths, freed: FreedMoths, finale: FinaleView) {
    this.moths = moths;
    this.freed = freed;
    this.finale = finale;
  }

  update({ sim }: Now): void {
    const { finale, freed, moths } = this;
    const t = finale.sinceSheFell(sim);
    if (freed.items.length === 0) freed.modelled = true;
    if (t <= 0) finale.modelled.flock = true;
    moths.begin();
    if (freed.modelled) {
      for (const f of freed.items) {
        // Head over heels until it has the knack; then it looks where it is going.
        const found = clamp01((f.age - f.wakes) * 2.5);
        const tint = DRY.map((c, i) => c * f.spread + (WET[i] as number) * (1 - f.spread)) as unknown as Rgb;
        moths.add({
          x: f.x, y: f.y, z: 0, size: f.size, spread: f.spread, beat: f.beat, lean: f.lean, tint,
          yaw: clamp(f.vx * 0.07, -0.8, 0.8) * found + Math.sin(f.age * 9 + f.id) * 0.7 * (1 - found),
          pitch: clamp(f.vy * -0.03, -0.35, 0.35) * found + Math.sin(f.age * 7) * 0.5 * (1 - found)
        });
      }
    }
    if (t > 0 && finale.modelled.flock) {
      for (const id of sim.freed) {
        const a = aloft(id, t);
        if (!a) continue;
        moths.add({
          x: a.x, y: a.y, z: a.front ? 2 : -2, size: a.size, spread: 1, beat: a.beat, tint: a.front ? NEAR : FAR,
          lean: clamp(a.vx * -0.05, -0.4, 0.4), yaw: clamp(a.vx * 0.24, -1.05, 1.05), pitch: Math.sin(a.turn + vary(id, 9) * 6) * 0.35 - 0.2
        });
      }
    }
    moths.end();
  }

  dismiss(): void {
    this.freed.modelled = this.finale.modelled.flock = false;
    this.moths.begin();
    this.moths.end();
  }
}
