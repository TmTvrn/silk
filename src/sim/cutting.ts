/**
 * Over her, for once: the last throw has carried you up past her, and between
 * your hands is the line she hangs by. A tight line cuts. She climbs, and if she
 * gets to you she mends it, and is not even cross. The less of it is left, the
 * more of a hurry she is in. Each cut shakes her some way down again, a full one
 * further than a quick one. Past full is two strands at once, and all the while
 * you wait for it she is coming.
 */
import { approach, clamp, clamp01, damp } from "../shared/math.ts";
import { beginFall } from "./falling.ts";
import { chargeOf } from "./larva/charge.ts";
import { announce } from "./larva/line.ts";
import { setLarvaState, takeHold } from "./larva/state.ts";
import type { Sim } from "./sim.ts";
import { ARENA, CUT, LARVA, SLIME } from "./tuning.ts";
import type { Dir } from "./types.ts";
import { setWeaverMode } from "./weaver/state.ts";

export interface CutState {
  /** Strands left in it. */
  left: number;
  /** How far up it she has come, 0 to 1. */
  near: number;
  /** How often she has got to you and mended it. She has only so much breath for climbing. */
  mends: number;
  /** This crossing has already met it. */
  met: boolean;
}
export const createCut = (): CutState => ({ left: CUT.STRANDS, near: 0, mends: 0, met: false });

const EDGE = ARENA.HALF_WIDTH - LARVA.RADIUS;

export function beginCut(sim: Sim): void {
  const { larva: l } = sim;
  sim.phase = "cut";
  Object.assign(sim.cut, createCut());
  l.power = l.tension = l.overfill = l.strainTime = 0;
  l.slime = 0;
  l.vx = (l.side || 1) * 9;
  setLarvaState(l, "air");
  setWeaverMode(sim, "dangles");
  sim.scrollV = 0;
  sim.emit({ type: "above" });
}

/** Where her line is, at the height you are at. */
export const ropeX = ({ weaver: w }: Sim): number => w.x * 0.55;

export function stepCut(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l, weaver: w, cut } = sim;
  sim.shaft.pace = sim.shaft.momentum = 0;
  l.stateTime += dt;
  climbAfterYou(sim, dt);
  if (cut.left <= 0) {
    if (w.modeTime > 0.9) beginFall(sim);
    return;
  }
  if (l.state === "cling") pull(sim, dir, dt);
  else cross(sim, dir, dt);
}

function climbAfterYou(sim: Sim, dt: number): void {
  const { weaver: w, cut, larva: l } = sim;
  w.modeTime += dt;
  w.flinch = Math.max(0, w.flinch - dt * 3);
  if (cut.left > 0 && w.modeTime > CUT.WAITS) cut.near += (dt * (1 + CUT.HURRIES * (CUT.STRANDS - cut.left))) / (CUT.CLIMBS * sim.patience * (1 + CUT.WINDED * cut.mends));
  const y = cut.left > 0 ? CUT.HER_Y + (CUT.HER_TOP - CUT.HER_Y) * clamp01(cut.near) : CUT.HER_Y;
  const was = w.y;
  w.y += (y - w.y) * damp(3.2, dt);
  w.vy = (w.y - was) / dt;
  w.stride = (w.stride + Math.abs(w.vy) * 0.06 * dt) % 1;
  // A long pendulum, with a good deal of her at the end of it.
  w.vx += -w.x * 3.4 * dt;
  w.vx *= Math.exp(-0.35 * dt);
  w.x = clamp(w.x + w.vx * dt, -5, 5);
  w.tilt += (clamp(w.vx * 0.05, -0.35, 0.35) - w.tilt) * damp(5, dt);
  if (cut.near < 1 || cut.left <= 0) return;
  // There. Good as new. And down she goes again.
  cut.near = 0;
  cut.mends++;
  cut.left = Math.min(CUT.STRANDS, cut.left + 1);
  l.vx = (l.side || 1) * 6;
  sim.emit({ type: "mended", left: cut.left });
}

function pull(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l, control } = sim;
  l.y += (CUT.YOU_Y - 1.2 * l.tension - l.y) * damp(5, dt);
  l.vy = 0;
  l.tension = Math.min(1, l.tension + dt / CUT.FILLS);
  if (l.tension >= 1) l.overfill = Math.min(SLIME.MAX_OVERFILL, l.overfill + dt * 0.3);
  announce(sim);
  if (dir === l.side) return;
  const power = l.tension + l.overfill;
  l.power = power;
  l.vx = -l.side * (CUT.SLOW + (CUT.FAST - CUT.SLOW) * Math.min(1, power));
  l.vy = 3;
  sim.cut.met = false;
  control.charge = 0;
  l.tension = l.overfill = 0;
  sim.emit({ type: "soar", x: l.x, y: l.y, power, side: l.side });
  setLarvaState(l, "zip");
}

function cross(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l, cut } = sim;
  const thrown = l.state === "zip";
  l.tension = approach(l.tension, 0, 9 * dt);
  if (!thrown) {
    l.vx += dir * LARVA.STEER * dt;
    l.vx *= Math.exp(-LARVA.AIR_DRAG * dt);
  }
  l.vy += ((CUT.YOU_Y - 1.6 - l.y) * 26 - l.vy * 6) * dt;
  const was = l.x - ropeX(sim);
  l.x += l.vx * dt;
  l.y += l.vy * dt;
  if (thrown && !cut.met && was * (l.x - ropeX(sim)) <= 0) meetRope(sim);
  if (Math.abs(l.x) < EDGE) return;
  const wall: Dir = l.x > 0 ? 1 : -1;
  l.x = wall * EDGE;
  if (dir === wall || (thrown && dir === 0 && l.power > 0)) {
    // Thrown across, you take hold of what you hit, if only for a moment.
    if (dir !== wall) {
      l.vx = -wall * 5;
      setLarvaState(l, "air");
      return;
    }
    takeHold(sim, wall);
    sim.emit({ type: "cling", x: l.x, y: l.y, side: wall });
  } else {
    l.vx *= -0.35;
    setLarvaState(l, "air");
  }
}

function meetRope(sim: Sim): void {
  const { larva: l, weaver: w, cut } = sim;
  const charge = chargeOf(l.power);
  cut.met = true;
  if (charge === 0) {
    // It only sings.
    l.vx *= -0.4;
    setLarvaState(l, "air");
    sim.emit({ type: "twang", x: l.x, y: l.y });
    return;
  }
  cut.left = Math.max(0, cut.left - (charge === 3 ? 2 : 1));
  cut.near = Math.max(0, cut.near - CUT.SHAKES[charge]);
  w.vx += Math.sign(l.vx) * 5;
  w.y -= 0.8;
  w.flinch = 1;
  sim.freeze = 0.07;
  sim.emit({ type: "saw", x: l.x, y: l.y, left: cut.left });
  if (cut.left > 0) return;
  setWeaverMode(sim, "dangles");
  sim.slow = 0.22;
  sim.slowTime = 0.8;
}
