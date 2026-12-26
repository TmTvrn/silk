/** Changes of state that several of the rules make: what the larva is doing, and what that resets. */
import { STRANDS_BY_INSTAR } from "../floors.ts";
import { wallThere } from "../guests/walls.ts";
import type { Sim } from "../sim.ts";
import { ARENA, LARVA, LINE, OUTSIDE } from "../tuning.ts";
import type { Difficulty, Dir, Larva, LarvaState } from "../types.ts";

/** How many strands hold you together. */
export function strandsFor(instar: number, difficulty: Difficulty): number {
  const strands = STRANDS_BY_INSTAR[instar] as number;
  return difficulty === "gentle" ? strands + 2 : difficulty === "bare" ? 1 : strands;
}

export function setLarvaState(larva: Larva, state: LarvaState): void {
  larva.state = state;
  larva.stateTime = 0;
}

/** A new skin, and as many strands as go with it. */
export function growTo(larva: Larva, instar: number, difficulty: Difficulty): void {
  larva.instar = instar;
  larva.maxHp = strandsFor(instar, difficulty);
  larva.hp = larva.maxHp;
}

/** Keeps you inside the shaft, where there is a shaft. Returns the wall you are against, if you are against one. */
export function touchWall(sim: Sim): Dir {
  const { larva } = sim;
  const edge = ARENA.HALF_WIDTH - LARVA.RADIUS;
  if (Math.abs(larva.x) < edge) return 0;
  const side: Dir = larva.x > 0 ? 1 : -1;
  if (!wallThere(sim, side, larva.y)) {
    if (Math.abs(larva.x) > OUTSIDE.FURTHEST) {
      larva.x = side * OUTSIDE.FURTHEST;
      larva.vx = 0;
    }
    return 0;
  }
  larva.x = side * edge;
  return side;
}

/** Takes hold of a wall, or of a lantern. Either way the line is measured from here. */
export function takeHold(sim: Sim, side: Dir, lanternId = 0): void {
  const { larva: l, control, mouth } = sim;
  l.side = side;
  l.lanternId = lanternId;
  l.vx = 0;
  l.strainTime = l.tension = l.overfill = l.forced = l.sunk = 0;
  l.gripLength = Math.hypot(mouth.x - l.x, mouth.y - l.y);
  control.zipsLeft = 1;
  control.releaseTime = 0;
  control.charge = 0;
  setLarvaState(l, "cling");
}

export function catchWall(sim: Sim, side: Dir): void {
  if (!wallThere(sim, side, sim.larva.y)) {
    sim.larva.vx = -side * 3;
    if (sim.larva.state === "zip") setLarvaState(sim.larva, "air");
    return;
  }
  takeHold(sim, side);
  sim.larva.vy = -LINE.PULL;
  sim.emit({ type: "cling", x: sim.larva.x, y: sim.larva.y, side });
}

/** Thrown clear of something with points on it. */
export function knockAway(larva: Larva, away: number): void {
  larva.vx = away * 13;
  larva.vy = 6;
  larva.slack = LINE.PAYOUT * 0.6;
  if (larva.state !== "dead") setLarvaState(larva, "air");
}

/** Off her, along the line you came in on. */
export function bounceOff(larva: Larva, nx: number, ny: number, power: number): void {
  larva.vx = -nx * (9 + 9 * power) + (Math.abs(nx) < 0.3 ? (larva.side || 1) * 6 : 0);
  larva.vy = -ny * (8 + 8 * power) - 3;
  larva.slack = 3;
  setLarvaState(larva, "air");
}
