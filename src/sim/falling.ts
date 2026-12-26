/**
 * All the way down, past everywhere you have been. There is no harm in it that
 * will not mend: only the others, going by, whom somebody could catch.
 */
import { retain } from "../shared/lists.ts";
import { approach, clamp, damp } from "../shared/math.ts";
import { stepCocoons } from "./hazards/cocoons.ts";
import { sweepShaft } from "./hazards/clearing.ts";
import { hurt } from "./larva/harm.ts";
import { setLarvaState, takeHold } from "./larva/state.ts";
import { landInCellar } from "./shaft.ts";
import type { Sim } from "./sim.ts";
import { ARENA, FALL, LARVA } from "./tuning.ts";
import type { Dir } from "./types.ts";
import { setWeaverMode } from "./weaver/state.ts";

export interface FallState {
  /** How far you have come down, and how fast. */
  fallen: number;
  speed: number;
  /** What is still to come up at you. */
  next: number;
}
export const createFallState = (): FallState => ({ fallen: 0, speed: 0, next: 0 });

/** What there is on the way, by how far down it is: one of the others, or a beam and where the way through it is. */
type Passing = { at: number; who: number; x: number } | { at: number; gap: number };
const WAY_DOWN: readonly Passing[] = [
  { at: 34, who: 0, x: -7 },
  { at: 76, gap: 5.5 },
  { at: 112, gap: -5.5 },
  { at: 146, who: 1, x: 7 },
  { at: 184, gap: 0 },
  { at: 212, gap: 6 },
  { at: 246, who: 2, x: -7 },
  { at: 280, gap: 4 },
  { at: 311, gap: -5 }
];
/** Which of the floors you have been on is going by, by the doors in hotel/wayDown.ts: the first is a little further off than the rest are apart. */
export const passing = ({ falling: f, floor }: Sim): number => clamp(floor - Math.ceil((f.fallen - 57) / 60), 0, floor);

const GAP = 3.4;
const EDGE = ARENA.HALF_WIDTH - LARVA.RADIUS;

export function beginFall(sim: Sim): void {
  const { larva: l } = sim;
  sweepShaft(sim);
  sim.phase = "fall";
  Object.assign(sim.falling, createFallState());
  l.tension = l.overfill = l.strainTime = l.power = 0;
  l.vy = 0;
  setLarvaState(l, "air");
  setWeaverMode(sim, "falls");
  sim.emit({ type: "falling" });
}

export function stepFall(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l, falling: f } = sim;
  const braking = l.state === "cling";
  // Nobody has ever fallen at the same speed all the way.
  const full = FALL.SPEED * (FALL.AT_FIRST + (1 - FALL.AT_FIRST) * Math.min(1, f.fallen / FALL.DISTANCE));
  f.speed = approach(f.speed, braking ? FALL.BRAKING : full, (braking ? 60 : 34) * dt);
  f.fallen += f.speed * dt;
  sim.scrollV = -f.speed;
  sim.scroll -= f.speed * dt;
  sim.landing += f.speed * dt;
  goWithYou(sim, dt);
  bringUp(sim);
  steer(sim, dir, dt);
  stepCocoons(sim, dt);
  retain(sim.cocoons, (c) => c.y < FALL.GONE_Y);
  stepBeams(sim, dt);
  if (f.fallen >= FALL.DISTANCE) landInCellar(sim);
}

/** She is over you, turning, with all her legs out, and there is nothing in the line. */
function goWithYou({ weaver: w, larva: l, time }: Sim, dt: number): void {
  w.modeTime += dt;
  w.flinch = 0;
  w.x += (Math.sin(time * 1.3) * 3 - w.x) * damp(2, dt);
  w.y += (FALL.HER_Y + (l.state === "cling" ? -4 : 0) + Math.sin(time * 2.1) - w.y) * damp(2.4, dt);
  w.vx = w.vy = 0;
  w.tilt = Math.sin(time * 1.7) * 0.5;
}

function bringUp(sim: Sim): void {
  const { falling: f, plan } = sim;
  const n = WAY_DOWN[f.next];
  if (!n || n.at > f.fallen) return;
  f.next++;
  // After hours it is all on the other hand, down here as well.
  const hand = sim.difficulty === "late" ? -1 : 1;
  if ("who" in n) {
    const id = plan.also[n.who];
    if (id !== undefined) sim.cocoons.push({ id, x: n.x * hand, y: FALL.FROM_Y, open: sim.alreadyFreed.has(id) || sim.freed.includes(id), falls: 0 });
    return;
  }
  const gap = n.gap * hand;
  for (const [x0, x1] of [[-ARENA.HALF_WIDTH, gap - GAP], [gap + GAP, ARENA.HALF_WIDTH]] as const) {
    if (x1 - x0 > 0.5) sim.barriers.push({ kind: "beam", id: sim.newId(), y: FALL.FROM_Y, x0, x1, age: 9 });
  }
}

function steer(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l } = sim;
  l.stateTime += dt;
  l.invulnerable = Math.max(0, l.invulnerable - dt);
  if (l.state === "cling") {
    l.y += (FALL.BRAKED_Y - l.y) * damp(3, dt);
    // The wall gets hot.
    l.tension = Math.min(1, l.stateTime / FALL.BEARS);
    if (dir === l.side && l.tension < 1) return;
    l.vx = -l.side * (dir === -l.side ? LARVA.LEAP_VX : 9);
    setLarvaState(l, l.tension < 1 ? "air" : "tumble");
    return;
  }
  l.tension = approach(l.tension, 0, 6 * dt);
  if (l.state === "tumble" && l.stateTime > 0.4) setLarvaState(l, "air");
  l.y += (FALL.YOU_Y - l.y) * damp(2.2, dt);
  l.vx += (l.state === "tumble" ? 0 : dir) * LARVA.STEER * dt;
  l.vx *= Math.exp(-(LARVA.AIR_DRAG + (dir === 0 ? LARVA.IDLE_DRAG : 0)) * dt);
  l.vx = clamp(l.vx, -LARVA.MAX_VX, LARVA.MAX_VX);
  l.x += l.vx * dt;
  if (Math.abs(l.x) < EDGE) return;
  const wall: Dir = l.x > 0 ? 1 : -1;
  l.x = wall * EDGE;
  if (dir !== wall || l.state !== "air") {
    l.vx *= -0.35;
    return;
  }
  takeHold(sim, wall);
  sim.emit({ type: "cling", x: l.x, y: l.y, side: wall });
}

/** Old wood. It goes, and so does a strand, unless that is the last one. */
function stepBeams(sim: Sim, dt: number): void {
  const { larva: l, falling: f } = sim;
  retain(sim.barriers, (n) => {
    const was = n.y;
    n.y += f.speed * dt;
    n.age += dt;
    const met = was < l.y && n.y >= l.y - 0.5 && l.x > n.x0 - LARVA.RADIUS && l.x < n.x1 + LARVA.RADIUS;
    if (!met) return n.y < FALL.GONE_Y;
    sim.emit({ type: "crush", x: l.x, y: l.y });
    if (l.hp > 1) hurt(sim, "barrier");
    l.vy = 6;
    f.speed *= 0.5;
    setLarvaState(l, "tumble");
    return false;
  });
}
