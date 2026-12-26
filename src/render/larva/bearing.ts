/** How it carries itself: for each thing it can be doing, what that does to every segment behind the head. */
import { clamp01, distance, ease } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA, LANTERN } from "../../sim/tuning.ts";
import type { Larva, LarvaState } from "../../sim/types.ts";
import type { Bead } from "../engine/verlet.ts";
import { RADII, SEGMENTS, shedding } from "./anatomy.ts";
import type { Grip } from "./grip.ts";

const WALL = ARENA.HALF_WIDTH;

/** How much further it goes into a lantern than against a wall, in its own radii. */
export const SINKS_IN = 0.2;

export interface Bearing {
  l: Larva;
  /** Seconds, for whatever repeats. */
  t: number;
  /** How far apart the segments want to be, this step. */
  gap: number;
  /** How stout it is. */
  fat: number;
  /** How it holds on, and how hard, 0 to 1. */
  grip: Grip;
  effort: number;
  /** How far each bead of it reaches, as it is seen. */
  solid: (i: number) => number;
  /** Curling its tail up, and to which side; what it does with itself while it waits. */
  curl: number;
  /** A quick wag of the tail. */
  shimmy: number;
  /** Drawn out for the pleasure of it, 0 to 1. */
  yawn: number;
  /** At the end: lying along the beam, looking over the edge. */
  perched: boolean;
}

/** How long it is, against how long it is at rest. */
export function lengthOf({ l, grip, yawn }: Bearing): number {
  switch (l.state) {
    case "fling":
    case "soar":
    case "zip":
      // Longest as the line takes it.
      return 1.22 + 0.42 * Math.exp(-l.stateTime * 5) * Math.max(0.5, l.power);
    case "hauled":
      return 1.5;
    case "cling":
      return grip.long.at;
    case "dead":
      return 0.92;
    default:
      return 1 + yawn * 0.28 + (l.moult > 0 ? moultingLength(shedding(l)) : 0);
  }
}

/** Hunched while it works itself loose, long as it pulls clear, and then a stretch. */
const moultingLength = (shed: number): number =>
  -0.16 * ease(shed / 0.3) * (1 - ease((shed - 0.3) / 0.1)) + 0.2 * ease((shed - 0.34) / 0.2) * (1 - ease((shed - 0.72) / 0.05)) + 0.24 * ease((shed - 0.8) / 0.08) * (1 - ease((shed - 0.92) / 0.08));

/** What is left of a segment's speed after a step, and how fast it falls. */
const HANGING = { keep: 0.965, fall: 42 };
const FLYING = { keep: 0.9, fall: 42 };
const THROWN = { keep: 0.965, fall: 14 };
/** Falling with everything else, so nothing pulls on it at all. */
const WEIGHTLESS = { keep: 0.994, fall: 40 };
export function airOf(state: LarvaState): { readonly keep: number; readonly fall: number } {
  switch (state) {
    case "fling":
    case "soar":
    case "zip":
    case "hauled":
      return FLYING;
    case "bite":
      return THROWN;
    case "dead":
      return WEIGHTLESS;
    default:
      return HANGING;
  }
}

export function bear(s: Bead, i: number, b: Bearing, head: Point, sim: Sim): void {
  const { l } = b;
  if (sim.phase === "fall" && l.state === "air") {
    fallFlat(s, i, b, head);
    return;
  }
  switch (l.state) {
    case "cling":
      if (l.lanternId) hug(s, i, b, head);
      else clingTo(s, i, b, head, sim.phase === "fall");
      return;
    case "fling":
    case "soar":
    case "zip":
      streamBehind(s, i, b, head);
      return;
    case "hauled":
      return;
    case "bite":
      beThrownAbout(s, i, sim, b.t);
      return;
    case "anchor":
    case "free":
      if (b.perched) lieAlong(s, i, b, head);
      else dangle(s, i, b, head);
      return;
    default:
      dangle(s, i, b, head);
  }
}

/** Flat on the wall, stomach to it, from the tail up as far as the line lets it; and from there up and away in one bow. */
function clingTo(s: Bead, i: number, { l, t, gap, grip, solid }: Bearing, head: Point, falling: boolean): void {
  const off = standsOff(i, WALL - l.side * head.x, grip, solid);
  // A wave down the body from the first foothold, for as long as it is only walking.
  const walking = grip.charge === 0 ? Math.max(0, Math.sin(t * 13 - i * 0.95)) * 0.05 : 0;
  const k = l.slime > 0 ? 0.14 : 0.34;
  s.x += (l.side * (WALL - off - walking) - s.x) * k;
  s.y += (head.y - i * gap - s.y) * 0.17;
  tremble(s, i, t, grip);
  // Sliding, it rattles over every brick there is.
  if (falling) s.x -= l.side * Math.abs(Math.sin(t * 57 - i * 1.3)) * 0.035;
}

/** How far off what it is on the middle of a bead is, when the head is `from` off it. */
function standsOff(i: number, from: number, { peel, press }: Grip, solid: (i: number) => number): number {
  const lie = solid(i) * press.at;
  const u = i / (SEGMENTS - 1);
  const away = u < peel.at ? Math.pow((peel.at - u) / peel.at, 1.35) : 0;
  return lie + Math.max(0, from - solid(0) * press.at) * away;
}

/** The strain of it shows first at the end that is being pulled. */
function tremble(s: Bead, i: number, t: number, { shake }: Grip): void {
  if (shake > 0.01) s.x += Math.sin(t * 84 + i * 1.7) * shake * 0.03 * (1 - (i / (SEGMENTS - 1)) * 0.7);
}

/** Round the belly of a lantern, which is warm: all of it, until the line begins to take it off again. */
function hug(s: Bead, i: number, { l, t, gap, grip, solid }: Bearing, head: Point): void {
  const cx = l.x + l.side * (LANTERN.RADIUS + 0.26);
  const { y } = l;
  const from = distance(head.x - cx, head.y - y) - LANTERN.RADIUS;
  // It gives more than bricks do.
  const ring = LANTERN.RADIUS + standsOff(i, from, grip, solid) - solid(i) * SINKS_IN;
  // From where the head is, down and under.
  const top = Math.atan2(head.y - y, l.side * (cx - head.x));
  const turn = top - (i * gap) / (LANTERN.RADIUS + solid(i) * 0.8);
  const held = Math.max(turn, -1.75);
  s.x += (cx - l.side * Math.cos(held) * ring - s.x) * 0.3;
  s.y += (y + Math.sin(held) * ring - s.y) * 0.3;
  tremble(s, i, t, grip);
}

/** Out behind you, straight as the line was, with a ripple of pure pleasure in it. */
function streamBehind(s: Bead, i: number, { l, t, gap }: Bearing, head: Point): void {
  const speed = distance(l.vx, l.vy);
  if (speed < 6) return;
  const wave = l.state === "soar" ? Math.sin(t * 21 - i * 1.05) * 0.045 * i * Math.min(1, l.stateTime * 5) : 0;
  const ux = l.vx / speed;
  const uy = l.vy / speed;
  s.x += (head.x - ux * i * gap - uy * wave - s.x) * 0.26;
  s.y += (head.y - uy * i * gap + ux * wave - s.y) * 0.26;
}

/** She throws herself about, and you are on the end of it. */
function beThrownAbout(s: Bead, i: number, { larva: l, weaver: w }: Sim, t: number): void {
  const dx = l.x - w.x;
  const dy = l.y - w.y;
  const d = distance(dx, dy) || 1;
  const whip = Math.sin(t * 17 - i * 0.75) * 0.022 * i;
  s.x += (dx / d) * 0.012 * i + (-dy / d) * whip;
  s.y += (dy / d) * 0.012 * i + (dx / d) * whip;
}

/** Stomach down, with both ends blown up behind it, like something dropped from a window that is hoping for the best. */
function fallFlat(s: Bead, i: number, { l, t, gap }: Bearing, head: Point): void {
  const u = i / (SEGMENTS - 1);
  const way = -(l.side || 1);
  const x = head.x + way * i * gap * 0.94;
  const y = head.y - 0.34 * Math.sin(u * Math.PI) + 0.62 * u * u * u + 0.05 * i * Math.sin(t * 23 - i * 1.1) * u;
  s.x += (x - s.x) * 0.2;
  s.y += (y - s.y) * 0.24;
}

/** At the end of the line, with nothing under it. */
function dangle(s: Bead, i: number, { l, t, gap, curl, shimmy }: Bearing, head: Point): void {
  s.x += Math.sin(t * 1.7 - i * 0.6) * 0.00016 * i;
  if (curl !== 0) curlUp(s, i, curl, gap, head);
  if (shimmy > 0) s.x += Math.sin(t * 27 - i * 0.8) * 0.0062 * i * shimmy;
  if (l.state === "air") reachForWall(s, i, l, head);
  if (l.moult > 0) workLoose(s, i, l, t);
}

/** Round into a comma, each segment a little further than the one above it. */
function curlUp(s: Bead, i: number, curl: number, gap: number, head: Point): void {
  let x = head.x;
  let y = head.y;
  let a = -Math.PI / 2 - curl * 0.35;
  for (let j = 1; j <= i; j++) {
    a += curl * 0.4 * Math.min(1, j / 2);
    x += Math.cos(a) * gap * 0.95;
    y += Math.sin(a) * gap * 0.95;
  }
  const k = 0.05 * Math.min(1, Math.abs(curl) * 2);
  s.x += (x - s.x) * k;
  s.y += (y - s.y) * k;
}

/** Tail first, belly to the wall, the way a cat arrives. */
function reachForWall(s: Bead, i: number, l: Larva, head: Point): void {
  const way = Math.sign(l.vx);
  const near = clamp01((way * head.x - 5.2) / 3.6) * clamp01((Math.abs(l.vx) - 5) / 8);
  if (near <= 0 || i < 2) return;
  s.x += way * near * 0.022 * (i - 1);
  s.y -= near * 0.026 * (i - 1);
}

/** Out of a skin: hunched and itching, then three long pushes, and then nothing to push against. */
function workLoose(s: Bead, i: number, l: Larva, t: number): void {
  const shed = shedding(l);
  const itch = ease(shed / 0.16) * (1 - ease((shed - 0.3) / 0.08));
  const push = ease((shed - 0.3) / 0.06) * (1 - ease((shed - 0.7) / 0.05));
  s.x += Math.sin(t * 31 + i * 1.3) * 0.0062 * itch + Math.sin(shed * 34 - i * 0.7) * 0.0026 * i * push;
}

/** Along the top of the last beam, with its chin over the edge. */
function lieAlong(s: Bead, i: number, { gap, fat, t }: Bearing, head: Point): void {
  const over = head.y + 0.98 + (RADII[i] as number) * fat * 0.9;
  const breath = 0.02 * Math.sin(t * 1.4 - i * 0.5);
  const x = i === 1 ? 0.2 : 0.2 + (i - 1.35) * gap;
  const y = i === 1 ? head.y + 0.52 : over + breath - (i === 2 ? 0.16 : 0);
  s.x += (head.x + x - s.x) * 0.14;
  s.y += (y - s.y) * 0.14;
}
