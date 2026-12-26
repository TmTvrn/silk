/** Rolling yourself up in your own line, and being let down it again. Your cocoon, a little early. */
import { approach, clamp, damp } from "../../shared/math.ts";
import type { Sim } from "../sim.ts";
import { LINE, WEAVER, WIND } from "../tuning.ts";
import type { LarvaControl } from "./larva.ts";
import type { Larva } from "../types.ts";

/** As high as you can roll yourself on a wall or a lantern: as high as you would hang from the shortest line. */
const TOP_Y = WEAVER.HOME_Y - WEAVER.MOUTH - WIND.SHORT;

/** How fast to go up with this much line left to roll: steadily, and to a soft stop. */
const pace = (left: number, fastest: number): number => clamp(left * 9, 0, fastest);

/** Nobody can stay rolled up for ever. Returns whether you still can. */
export function catchBreath(c: LarvaControl, up: boolean, dt: number): boolean {
  c.tired = up && !c.spent ? c.tired + dt : Math.max(0, c.tired - dt * WIND.REST);
  if (c.tired > WIND.BREATH) c.spent = true;
  if (c.tired <= 0) c.spent = false;
  return up && !c.spent;
}

/** In the air: straight up the line, whatever you weigh, from the first moment you ask. */
export function windInAir({ mouth, shaft }: Sim, l: Larva, dt: number): void {
  const dx = mouth.x - l.x;
  const dy = mouth.y - l.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;
  const left = d - WIND.SHORT - shaft.lead;
  const dv = (pace(left, WIND.SPEED) - (l.vx * nx + l.vy * ny)) * damp(WIND.GRASP, dt);
  l.vx += nx * dv;
  l.vy += ny * dv;
  // What is rolled up is not hanging under you: the line is as long as it is now.
  l.slack = Math.max(WIND.SHORT - LINE.HANG, d - LINE.HANG - shaft.lead - WIND.SAG);
}

/** Holding on: drawn up whatever you are holding. Returns how fast. */
export const windUpWall = ({ larva: l }: Sim, dt: number): number =>
  (l.vy += (pace(TOP_Y - l.y, WIND.WALL_SPEED) - l.vy) * damp(WIND.GRASP, dt));

/** The same with a lantern under your arm, which is heavier. */
export const lanternPace = (y: number): number => pace(TOP_Y - y, WIND.LANTERN_SPEED);

/** How far you are from her, if she were at home. */
export const lineOut = ({ mouth, shaft }: Sim, l: Larva): number => Math.hypot(mouth.x - l.x, mouth.y - l.y) - shaft.lead;

/** Counts the turns of line round you, by how much shorter it has just become. */
export function countTurns(sim: Sim, before: number, dt: number): void {
  const { larva: l } = sim;
  if (sim.reeling) {
    const halves = Math.floor(l.wound * 2);
    l.wound += clamp(before - lineOut(sim, l), 0, WIND.SPEED * 1.3 * dt) / WIND.TURN;
    if (Math.floor(l.wound * 2) > halves) sim.emit({ type: "wind", x: l.x, y: l.y });
    return;
  }
  // Thrown, or pulling for a wall, you spin out of it at once.
  const rate = l.state === "cling" ? Math.abs(l.vy) : l.state === "air" && sim.control.lastDir === 0 ? WIND.LET_DOWN : WIND.UNWIND;
  l.wound = approach(l.wound, 0, (rate / WIND.TURN) * dt);
}
