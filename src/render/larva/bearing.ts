/** How it carries itself: for each thing it can be doing, what that does to every segment behind the head. */
import { clamp01, distance, ease, lerp, smooth } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA, LANTERN, LINE } from "../../sim/tuning.ts";
import type { Larva, LarvaState } from "../../sim/types.ts";
import type { Bead } from "../engine/verlet.ts";
import { RADII, SEGMENTS, shedding } from "./anatomy.ts";

const WALL = ARENA.HALF_WIDTH;
/** How far its feet hold it off whatever it is standing on. */
const STAND = 0.1;

export interface Bearing {
  l: Larva;
  /** Seconds, for whatever repeats. */
  t: number;
  /** How far apart the segments want to be, this step. */
  gap: number;
  /** How stout it is. */
  fat: number;
  /** How hard it is holding on, 0 to 1, and how far past that. */
  effort: number;
  strain: number;
  /** Drawn in to spring, 0 to 1. */
  crouch: number;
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
export function lengthOf({ l, effort, strain, crouch, yawn }: Bearing): number {
  switch (l.state) {
    case "fling":
    case "soar":
    case "zip":
      // Longest as the line takes it.
      return 1.22 + 0.42 * Math.exp(-l.stateTime * 5) * Math.max(0.5, l.power);
    case "hauled":
      return 1.5;
    case "cling":
      return lerp(0.9, 1.2, effort) + strain * 0.2 - crouch * 0.34;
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
  switch (l.state) {
    case "cling":
      if (l.lanternId) hug(s, i, b, head);
      else clingTo(s, i, b, head);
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

/** Standing on the wall. Humped, with nothing to pull against; drawn out straight from its last feet when there is. */
function clingTo(s: Bead, i: number, { l, t, gap, fat, effort, strain, crouch }: Bearing, head: Point): void {
  const u = i / (SEGMENTS - 1);
  const slack = 1 - effort;
  const hump = slack * (0.13 + 0.03 * Math.sin(t * 1.9)) * Math.sin(clamp01((u - 0.14) / 0.86) * Math.PI);
  // Where the wall runs past it, it has to keep walking.
  const walking = l.y <= ARENA.FLOOR + 0.02 ? Math.max(0, Math.sin(t * 9 - i * 0.95)) * 0.07 : 0;
  const stand = (RADII[i] as number) * fat * 0.96 + STAND + hump + walking + crouch * 0.12 * Math.sin(u * Math.PI);
  const from = WALL - l.side * head.x;
  const off = lerp(from, stand, smooth(clamp01(i / (2 + 2.2 * effort))));
  // Its grip goes from the tail up, and it swings out from the wall before it falls.
  const going = l.strainTime / LINE.GRIP_TIME;
  const loose = 0.9 * Math.pow(going, 1.5) * u * u;
  s.x += (l.side * (WALL - off - loose) - s.x) * (l.slime > 0 ? 0.1 : 0.2);
  s.y += (head.y - i * gap - s.y) * 0.1;
  // The strain of it shows first at the end that is being pulled.
  const shake = Math.max(0, effort - 0.86) * 0.05 + strain * 0.022 + going * going * 0.07;
  if (shake > 0) s.x += Math.sin(t * 84 + i * 1.7) * shake * (1 - u * 0.6);
}

/** Round the belly of a lantern, which is warm. */
function hug(s: Bead, i: number, { l, gap, fat }: Bearing, head: Point): void {
  const ring = LANTERN.RADIUS + (RADII[i] as number) * fat * 0.9 + 0.06;
  const cx = l.x + l.side * (LANTERN.RADIUS + 0.26);
  const turn = (i * gap) / ring;
  // As far as its arms go. After that it hangs.
  const held = Math.min(turn, 0.95);
  const x = cx - l.side * Math.cos(held) * ring;
  const y = head.y - Math.sin(held) * ring - (turn - held) * ring;
  s.x += (x - s.x) * 0.16;
  s.y += (y - s.y) * 0.12;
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
  s.x += way * near * 0.017 * (i - 1);
  s.y -= near * 0.004 * (i - 1);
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
