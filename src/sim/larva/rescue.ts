/** She will not let you fall. While she retrieves you the shaft and its hazards wait. */
import { ease, lerp } from "../../shared/math.ts";
import type { Sim } from "../sim.ts";
import { LARVA, LINE, RESCUE, WEAVER } from "../tuning.ts";
import { goProwl, setWeaverMode } from "../weaver/state.ts";
import { hurt } from "./harm.ts";
import { setLarvaState } from "./state.ts";

export interface Rescue {
  fromX: number;
  fromY: number;
  catchX: number;
  catchY: number;
  caught: boolean;
}

export function snap(sim: Sim): void {
  const { larva: l, weaver: w } = sim;
  sim.stats.slips++;
  sim.emit({ type: "slip", x: l.x, y: l.y });
  sim.freeze = 0.065;
  sim.scrollV = sim.shaft.momentum = sim.shaft.pace = 0;
  sim.rescue = {
    fromX: w.x, fromY: w.y, catchX: l.x * 0.42,
    catchY: l.y + 0.5 * LARVA.GRAVITY * RESCUE.FALL ** 2, caught: false
  };
  l.vx = (sim.rescue.catchX - l.x) / RESCUE.FALL;
  l.vy = l.power = l.tension = l.strainTime = l.overfill = l.forced = l.sunk = 0;
  setLarvaState(l, "tumble");
  setWeaverMode(sim, "rescue", RESCUE.TOTAL);
}

export function stepRescue(sim: Sim, r: Rescue, dt: number): void {
  const { larva: l, weaver: w } = sim;
  const t = Math.min(RESCUE.TOTAL, w.modeTime + dt);
  w.modeTime = t;
  const dive = ease(t / RESCUE.FALL);
  const up = ease((t - RESCUE.TIED) / (RESCUE.TOTAL - RESCUE.TIED));
  const home = sim.phase === "climb" ? WEAVER.AWAY_Y : WEAVER.HOME_Y;
  const x = lerp(lerp(r.fromX, r.catchX, dive), 0, up);
  const y = lerp(lerp(r.fromY, r.catchY + WEAVER.MOUTH + 0.65, dive), home, up);
  w.vx = (x - w.x) / dt;
  w.vy = (y - w.y) / dt;
  w.stride = (w.stride + Math.abs(y - w.y) * 0.085) % 1;
  w.tilt *= 1 - dive;
  w.x = x;
  w.y = y;
  l.stateTime += dt;
  if (t < RESCUE.FALL) {
    l.x += l.vx * dt;
    l.vy = LARVA.GRAVITY * t;
    l.y = r.catchY + 0.5 * LARVA.GRAVITY * (t * t - RESCUE.FALL ** 2);
    return;
  }

  const hang = home - WEAVER.MOUTH - LINE.HANG - sim.shaft.lead;
  l.x = x;
  l.y = lerp(r.catchY, hang, up);
  l.vx = l.vy = 0;
  if (!r.caught) {
    r.caught = true;
    sim.emit({ type: "bite" });
    l.invulnerable = 0;
    hurt(sim, "snap");
    if (l.hp <= 0) {
      sim.rescue = null;
      setWeaverMode(sim, "stagger", 2);
      return;
    }
  }
  if (t < RESCUE.TOTAL) return;
  sim.rescue = null;
  l.slack = 0;
  l.invulnerable = LARVA.INVULN;
  sim.control.tapDir = 0;
  sim.control.releaseTime = 0;
  sim.mind.heave = 0;
  setLarvaState(l, "air");
  goProwl(sim, 1);
}
