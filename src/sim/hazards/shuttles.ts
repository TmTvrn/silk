/** The shuttles: shot from wall to wall on a wire, at the height you hang at. Roll up over one, or hold a wall and be under it. */
import { retain } from "../../shared/lists.ts";
import { struckBy } from "../larva/harm.ts";
import { setLarvaState } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { ARENA, LARVA, LINE, SHUTTLE, WEAVER, WIND } from "../tuning.ts";
import { cutsLine } from "../weaver/last.ts";
import type { Shuttle } from "../types.ts";

/** Drawn on the map, but not on its wire yet. */
export interface Loaded {
  y: number;
  dir: -1 | 1;
}

/** Where you hang on a climb when you do nothing at all. */
export const SHUTTLE_Y = WEAVER.HOME_Y + 0.5 - WEAVER.MOUTH - LINE.HANG - WIND.SAG;

const FAR_SIDE = ARENA.HALF_WIDTH + SHUTTLE.HALF_LENGTH;

export function stepShuttles(sim: Sim, dt: number): void {
  if (sim.phase === "climb") tighten(sim, dt);
  retain(sim.shuttles, (n) => {
    const before = n.wait;
    n.wait -= dt;
    if (n.wait > 0) return true;
    if (before > 0) sim.emit({ type: "shuttle", y: n.y, dir: n.dir, off: true });
    const was = n.x;
    n.x += n.dir * SHUTTLE.SPEED * dt;
    if (cutsLine(sim, n, was)) return false;
    meetLarva(sim, n);
    return n.x * n.dir < FAR_SIDE;
  });
}

/** The next wire comes tight in time for the shuttle to cross as its row on the map gets to you. One at a time. */
function tighten(sim: Sim, dt: number): void {
  const { shaft } = sim;
  shaft.sinceWire += dt;
  const warning = SHUTTLE.WARNING * sim.patience;
  for (const n of shaft.loaded) n.y -= sim.scrollV * dt;
  // Thrown well past one, you have dealt with it.
  retain(shaft.loaded, (n) => n.y > SHUTTLE_Y - SHUTTLE.PAST);
  const [next] = shaft.loaded;
  if (!next || shaft.sinceWire < SHUTTLE.APART || next.y > SHUTTLE_Y + sim.plan.haulSpeed * warning) return;
  shaft.loaded.shift();
  shaft.sinceWire = 0;
  sim.shuttles.push({ id: sim.newId(), y: SHUTTLE_Y, x: -next.dir * FAR_SIDE, dir: next.dir, wait: warning });
  sim.emit({ type: "shuttle", y: SHUTTLE_Y, dir: next.dir, off: false });
}

function meetLarva(sim: Sim, n: Shuttle): void {
  const { larva: l } = sim;
  if (l.state === "dead" || l.invulnerable > 0) return;
  const reach = LARVA.RADIUS * 0.6 - SHUTTLE.KINDNESS;
  if (Math.abs(n.x - l.x) > SHUTTLE.HALF_LENGTH + reach || Math.abs(n.y - l.y) > SHUTTLE.HALF_HEIGHT + reach) return;
  if (!struckBy(sim, "shuttle")) return;
  l.vx = n.dir * 11;
  l.vy = 6;
  l.slack = 0;
  sim.shaft.momentum = 0;
  if (l.hp > 0) setLarvaState(l, "air");
}

/** Seconds until it gets to `x`, or less than nothing once it has gone by. */
export const shuttleComes = (n: Shuttle, x: number): number =>
  Math.max(0, n.wait) + ((x - n.x) * n.dir + SHUTTLE.HALF_LENGTH) / SHUTTLE.SPEED;
