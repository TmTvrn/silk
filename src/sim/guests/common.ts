/** What the guests have in common: where your line is, being near one, and being stopped by one. */
import { clamp01 } from "../../shared/math.ts";
import { setLarvaState, takeHold } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { ARENA, LARVA, LINE } from "../tuning.ts";
import type { Deed, Guest, GuestKind, Larva, LarvaState } from "../types.ts";

export const EDGE = ARENA.HALF_WIDTH - LARVA.RADIUS;

/** `by` is which of the others did it, when it was one of them and not you. */
export const tell = (sim: Sim, g: Guest, deed: Deed, by?: GuestKind): void => sim.emit({ type: "guest", id: g.id, kind: g.kind, deed, x: g.x, y: g.y, ...(by && { by }) });

/** You got the better of it; or one of the others did, whom you had something to do with. */
export function foil(sim: Sim, g: Guest, by?: GuestKind): void {
  g.gone = true;
  tell(sim, g, "foiled", by);
}

/** Whoever is just over the landing is there to be looked at. They show you what they do, and it costs you nothing. */
export const overLanding = (sim: Sim, g: Guest): boolean => g.y - sim.landing < 14;

/** Nothing is cut that is not there to be seen being cut: your line goes on a long way past the top of the picture. */
export const inSight = (g: Guest): boolean => g.y < ARENA.TOP - 2;

/** Where your line is at this height. */
export function lineX({ larva: l, mouth }: Sim, y: number): number {
  return l.x + (mouth.x - l.x) * clamp01((y - l.y) / Math.max(1, mouth.y - l.y));
}
/** Whether your line passes this close to a place above you. */
export const lineNear = (sim: Sim, x: number, y: number, r: number): boolean =>
  sim.larva.state === "cling" && y > sim.larva.y + 1.2 && y < sim.mouth.y && Math.abs(lineX(sim, y) - x) < r;
/** A tight line across something between two places is cutting it. */
export const lineCutting = (sim: Sim, y: number, x0: number, x1: number): boolean => {
  const { larva: l } = sim;
  if (l.state !== "cling" || l.tension < LINE.TAUT || y <= l.y + 1 || y >= sim.mouth.y) return false;
  const at = lineX(sim, y);
  return at > x0 && at < x1;
};

const MOVING: ReadonlySet<LarvaState> = new Set(["air", "soar", "zip", "tumble"]);
export const moving = (l: Larva): boolean => MOVING.has(l.state);
/** Thrown by a line that was tight. A loose throw is only a hop, and protects you from nothing. */
export const atSpeed = (l: Larva): boolean => l.state === "soar" && l.power >= LINE.TAUT;
export const onWall = (l: Larva): boolean => l.state === "cling" && l.lanternId === 0;
export const near = ({ larva: l }: Sim, g: Guest, r: number): boolean => Math.hypot(g.x - l.x, g.y - l.y) < r;

export const heldGuest = (sim: Sim): Guest | undefined =>
  sim.larva.lanternId ? sim.guests.find((n) => n.id === sim.larva.lanternId) : undefined;

/** Takes hold of it if it is close, you are asking to, and you have not only just left it. */
export function latch(sim: Sim, g: Guest, close: boolean): void {
  const { larva: l, control } = sim;
  const dir = control.lastDir;
  if (!close || l.state !== "air" || l.slime > 0 || dir === 0 || g.shy > 0 || l.lanternId) return;
  takeHold(sim, dir, g.id);
  sim.emit({ type: "latch", x: g.x, y: g.y, side: dir });
}

/** The end of a throw: back down on to your line. */
export function stopThrow(sim: Sim, vy = -10): void {
  const { larva: l } = sim;
  l.vy = vy;
  l.vx *= 0.3;
  l.power = 0;
  sim.shaft.momentum = 0;
  if (l.state !== "dead") setLarvaState(l, "air");
}
