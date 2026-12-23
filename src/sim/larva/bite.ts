/** The first skin: teeth in. It is a hold on her, and it asks the same question as every other. */
import { damp } from "../../shared/math.ts";
import type { Sim } from "../sim.ts";
import { BITE } from "../tuning.ts";
import type { Dir } from "../types.ts";
import { damageLeg } from "../weaver/damage.ts";
import { recover, setWeaverMode } from "../weaver/state.ts";
import { hurt } from "./harm.ts";
import { bounceOff, setLarvaState } from "./state.ts";

export function sinkTeeth(sim: Sim, dir: Dir, nx: number, ny: number, open: boolean): void {
  const { larva: l, control } = sim;
  control.biteX = -nx * BITE.REACH;
  control.biteY = -ny * BITE.REACH;
  control.chewTime = 0;
  control.biteDir = dir;
  l.vx = l.vy = 0;
  setLarvaState(l, "bite");
  sim.mind.chain = 0;
  setWeaverMode(sim, "bitten", (open ? BITE.TIME_WHEN_OPEN : BITE.TIME) * sim.patience);
  sim.emit({ type: "sink", x: l.x, y: l.y });
}

export function stepBite(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l, weaver: w, control } = sim;
  const k = damp(40, dt);
  l.x += (w.x + control.biteX - l.x) * k;
  l.y += (w.y + control.biteY - l.y) * k;
  const off = Math.hypot(control.biteX, control.biteY) || 1;
  const nx = -control.biteX / off;
  const ny = -control.biteY / off;
  if (w.mode !== "bitten") {
    bounceOff(l, nx, ny, 0.8);
    return;
  }
  // The other way is away, here as on a wall.
  if (dir !== control.biteDir) {
    l.invulnerable = Math.max(l.invulnerable, 0.6);
    bounceOff(l, nx, ny, 0.8);
    recover(sim, 0.5);
    return;
  }
  if (w.modeTime >= w.modeLength) {
    l.invulnerable = 0;
    bounceOff(l, nx, ny, 1);
    hurt(sim, "bite");
    recover(sim, 0.5);
    return;
  }
  const tell = w.modeLength - sim.clawTell;
  if (w.modeTime > tell && w.modeTime - dt <= tell) sim.emit({ type: "claws", time: sim.clawTell });
  control.chewTime += dt;
  if (control.chewTime < BITE.CHEW_EVERY) return;
  control.chewTime = 0;
  sim.stats.chews++;
  sim.emit({ type: "chew", x: l.x, y: l.y, n: 1 });
  w.flinch = 1;
  damageLeg(sim, 1, false);
}
