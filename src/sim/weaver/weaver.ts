/** Her: what she remembers, and how she moves. What she is trying to do is in behaviours.ts. */
import { approach, clamp, damp } from "../../shared/math.ts";
import { FLOORS } from "../floors.ts";
import type { Sim } from "../sim.ts";
import { DROP, WEAVER } from "../tuning.ts";
import type { Attack, Weaver } from "../types.ts";
import type { Steering } from "./behaviours.ts";
import { BEHAVIOURS, LUNGES } from "./behaviours.ts";
import { sway } from "./last.ts";

/** What she has in mind. Nobody draws any of this. */
export interface WeaverMind {
  /** Moves she has already decided on. */
  queue: Attack[];
  lastAttack: Attack | null;
  /** Volleys or drops still to come in this attack. */
  chain: number;
  /** The leg is half gone, and she fights differently. */
  enraged: boolean;
  /** She has caught you once on this floor, and let you off. */
  warned: boolean;
  /** Where she has chosen to stand, and which wall she is stringing a web from. */
  post: number;
  weaveFrom: -1 | 1;
  /** Seconds of a limp line you have rolled up. */
  takenUp: number;
  /** Which way the gaps in her ring will be when it shuts, and which way it turns to get there. */
  ringTo: number;
  ringSpin: -1 | 1;
  /** On a climb, seconds since she last spat at you. */
  snipeTime: number;
  /** How far this heave has lifted her. */
  heave: number;
}

export const createMind = (): WeaverMind => ({
  queue: [], lastAttack: null, chain: 0, enraged: false, warned: false, post: 0, weaveFrom: 1, takenUp: 0, ringTo: 0, ringSpin: 1, snipeTime: 0, heave: 0
});

export function createWeaver(floor: number): Weaver {
  const legHp = new Array<number>(WEAVER.LEGS).fill(0);
  FLOORS.forEach((plan, f) => {
    if (plan.leg !== null) legHp[plan.leg] = f < floor ? 0 : plan.legHp;
  });
  return {
    x: 0, y: WEAVER.HOME_Y, vx: 0, vy: 0, tilt: 0, mode: "sleep", modeTime: 0, modeLength: 0,
    legHp, stride: 0, aimX: 0, aimY: 0, aimLocked: false, fromY: WEAVER.HOME_Y, flinch: 0
  };
}

export function stepWeaver(sim: Sim, dt: number): void {
  const { weaver: w, larva: l } = sim;
  w.modeTime += dt;
  w.flinch = Math.max(0, w.flinch - dt * 3);
  const done = w.modeLength > 0 && w.modeTime >= w.modeLength;
  const lunge = LUNGES[w.mode];
  if (lunge) {
    lunge(sim, dt, done);
    return;
  }
  const to: Steering = {
    x: w.x,
    y: sim.phase === "climb" ? WEAVER.AWAY_Y : WEAVER.HOME_Y,
    speed: sim.plan.prowlSpeed,
    lean: clamp((l.x - w.x) * 0.045, -0.4, 0.4)
  };
  BEHAVIOURS[w.mode]?.(sim, to, dt, done);
  if (w.mode === "basks") sway(sim, dt);
  else steer(sim, to, dt);
}

function steer(sim: Sim, to: Steering, dt: number): void {
  const { weaver: w, mind } = sim;
  const { speed } = to;
  const limit = w.mode === "dropWindup" ? DROP.X_LIMIT : WEAVER.X_LIMIT;
  const wantX = clamp((clamp(to.x, -limit, limit) - w.x) * 6, -speed, speed);
  const wantY = clamp((to.y - w.y) * 5, w.mode === "enter" ? -34 : -14, w.mode === "shift" || w.mode === "away" ? 24 : 14);
  const k = damp(9, dt);
  w.vx += (wantX - w.vx) * k;
  w.vy += (wantY - w.vy) * k;
  w.x = clamp(w.x + w.vx * dt, -DROP.X_LIMIT, DROP.X_LIMIT);

  // Each heave lifts her against her planted feet, then she settles into the next.
  const pulling = w.mode !== "sleep" && sim.scrollV > 1;
  const before = w.stride;
  w.stride = (w.stride + dt * (pulling ? 0.35 + sim.shaft.pace * 0.095 : 0) + dt * Math.abs(w.vx) * 0.05) % 1;
  if (pulling && Math.floor(before * 2) !== Math.floor(w.stride * 2)) sim.emit({ type: "haul", set: w.stride < 0.5 ? 0 : 1 });
  const heave = pulling ? Math.sin(w.stride * Math.PI * 4) * WEAVER.HEAVE : approach(mind.heave, 0, 2 * dt);
  w.y += w.vy * dt + heave - mind.heave;
  mind.heave = heave;
  w.tilt += (to.lean - w.tilt) * damp(7, dt);
}
