import { clamp01, lerp, vary } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { INK, PALE } from "../../palette.ts";
import { Frame } from "../frame.ts";

/** How a spiderling is holding itself: what its mind decides, or a fall does. */
export interface Bearing {
  readonly id: number;
  readonly clock: number;
  /** Every foot flung out, 0 to 1; over its eyes; out to you; up to be picked up; up like hers; tucked in; hand over hand; holding the thread the wrong way up. */
  splay: number;
  hide: number;
  reach: number;
  beg: number;
  pose: number;
  tuck: number;
  reel: number;
  grip: number;
  gazeX: number;
  gazeY: number;
  /** 0 open, 1 shut. */
  lids: number;
  /** How far its feet trail behind it. */
  trail: number;
  foot: number;
  tap: number;
  /** How far the silk on it has turned as it pays out. */
  wind: number;
}

/** Knee and foot of each pair, from the front ones back, measured on it as it hangs head down. */
const REST = [[0.44, -0.1, 0.52, -0.66], [0.6, 0.12, 0.84, -0.5], [0.62, 0.36, 0.96, -0.2], [0.46, 0.62, 0.78, 0.14]] as const;
const SPLAY = [[0.36, -0.44, 0.62, -0.98], [0.56, -0.12, 1.12, -0.3], [0.56, 0.28, 1.12, 0.44], [0.38, 0.6, 0.68, 1.12]] as const;
const TUCK = [[0.34, -0.2, 0.08, -0.4], [0.42, -0.02, 0.14, -0.34], [0.46, 0.16, 0.2, -0.24], [0.46, 0.36, 0.3, -0.1]] as const;
/** Head up, holding on in front, the rest let hang. */
const GRIP = [[0.3, -0.42, 0.03, -0.94], [0.44, -0.3, 0.04, -0.72], [0.66, 0.1, 0.72, 0.6], [0.5, 0.44, 0.62, 0.92]] as const;
const SIDES = [-1, 1] as const;
const HIPS = [-0.18, -0.08, 0.04, 0.14] as const;

/** What it is made of. The ones on duty in the shaft have red eyes, because they will hurt you; nobody else's may be. */
export interface Coat {
  shell: Rgb;
  silk: Rgb;
  eye: Rgb;
  /** How much its eyes light up its face, 0 to 1. */
  glare: number;
}
export const ON_DUTY: Coat = { shell: INK, silk: [0.6, 0.55, 0.48], eye: [0.85, 0.1, 0.035], glare: 0.1 };

const at = new Frame();
/** The knee and the foot of the leg being drawn. */
const leg = { ku: 0, kv: 0, fu: 0, fv: 0 };

function toward(ku: number, kv: number, fu: number, fv: number, k: number): void {
  leg.ku = lerp(leg.ku, ku, k);
  leg.kv = lerp(leg.kv, kv, k);
  leg.fu = lerp(leg.fu, fu, k);
  leg.fv = lerp(leg.fv, fv, k);
}
const like = (pose: readonly [number, number, number, number], k: number): void => toward(pose[0], pose[1], pose[2], pose[3], k);

/** `size` across, at (x, y), turned by `angle` and squashed by `squash`. */
export function drawSpiderling(s: ShapeBatch, x: number, y: number, angle: number, size: number, squash: number, b: Bearing, coat: Coat = ON_DUTY): void {
  at.set(x, y, angle, size * (1 - squash * 0.5), size * (1 + squash));
  s.shade(x, y, 1.05 * size, 0.34);
  const breath = Math.sin(b.clock * (2.2 + vary(b.id, 8))) * 0.012;
  for (let i = 0; i < 8; i++) drawLeg(s, b, i, size, coat.shell);

  // Wound with silk as she is, though none of them has much yet.
  const r = (0.45 + breath) * (0.9 + vary(b.id, 9) * 0.2) * size;
  at.limb(s, 0, 0.28, 0, 0.42, r * 0.8, r * 0.7, coat.shell, 1.25, 0.6);
  s.spool(at.X(0, -0.1), at.Y(0, -0.1), at.X(0, 0.92), at.Y(0, 0.92), r, coat.silk, vary(b.id, 13) + b.wind, 0, 0.58 + vary(b.id, 10) * 0.3, 0);
  at.ball(s, 0, -0.1, 0.285 * size, coat.shell, 1.2, 0.5);
  drawFace(s, b, size, coat);
}

/** Two joints and a foot. Whatever it is doing, each foot does its own version, a little late. */
function drawLeg(s: ShapeBatch, b: Bearing, i: number, size: number, shell: Rgb): void {
  const o = i < 4 ? -1 : 1;
  const p = i % 4;
  const own = vary(b.id, 20 + i) - 0.5;
  like(REST[p] as (typeof REST)[number], 1);
  if (b.grip > 0) like(GRIP[p] as (typeof GRIP)[number], b.grip);
  if (b.tuck > 0) like(TUCK[p] as (typeof TUCK)[number], b.tuck);
  if (p === 0) {
    if (b.reach > 0) {
      // Feeling the air between you.
      const gu = at.inwardX(b.gazeX, b.gazeY) * o;
      const gv = at.inwardY(b.gazeX, b.gazeY);
      const paw = Math.sin(b.clock * 5 + o * 1.4) * 0.13;
      toward(0.36 + gu * 0.2, -0.26 + gv * 0.16 + paw * 0.4, 0.2 + gu * 0.62, -0.34 + gv * 0.62 + paw, b.reach * 0.9);
    }
    if (b.beg > 0) toward(0.3 + 0.05 * Math.sin(b.clock * 11), -0.62, 0.24 + 0.13 * Math.sin(b.clock * 11 + 0.6), -1.14, b.beg);
    if (b.hide > 0) toward(0.44, -0.42, 0.07, -0.2, b.hide);
    if (b.pose > 0) toward(0.56, -0.36, 0.92, -0.92 + Math.sin(b.clock * 9 + o) * 0.05, b.pose);
  }
  if (p === 3 && b.reel > 0) {
    // One foot over the other, up the thread.
    const hand = Math.sin(b.clock * 7 + (o > 0 ? Math.PI : 0));
    toward(0.34, 0.86 + hand * 0.06, 0.03, 1.12 + hand * 0.16, b.reel);
  }
  if (b.splay > 0) like(SPLAY[p] as (typeof SPLAY)[number], clamp01(b.splay * (1.1 + own * 0.4)));
  const idle = Math.sin(b.clock * (1.7 + own) + i * 2.1) * 0.03 * (1 - b.tuck);
  const lift = b.foot === i ? b.tap * 0.17 : 0;
  const hip = HIPS[p] as number;
  const kx = o * leg.ku + b.trail * 0.35;
  const ky = leg.kv + idle * 0.5 + lift * 0.5 + own * 0.05;
  at.limb(s, o * 0.16, hip, kx, ky, 0.068 * size, 0.05 * size, shell, 1.25, 0.25);
  at.limb(s, kx, ky, o * leg.fu * (1 + own * 0.14) + b.trail, leg.fv + idle + lift, 0.05 * size, 0.013 * size, shell, 1.25, 0.25);
}

/** Two that look and two that only watch. */
function drawFace(s: ShapeBatch, b: Bearing, size: number, { shell, eye, glare }: Coat): void {
  const gu = at.inwardX(b.gazeX, b.gazeY);
  const gv = at.inwardY(b.gazeX, b.gazeY);
  const chew = Math.sin(b.clock * 6.5) * 0.02;
  for (const o of SIDES) at.limb(s, o * 0.08, -0.3, o * (0.07 + chew), -0.46, 0.042 * size, 0.02 * size, shell, 1.1, 0.4);
  const open = 1 - b.lids;
  const wide = 0.092 * (1 + 0.22 * b.splay) * size;
  for (const o of SIDES) {
    const u = o * 0.118 + gu * 0.03;
    const v = -0.225 + gv * 0.03;
    if (open < 0.25) {
      at.line(s, u - 0.075, v - 0.02, u + 0.075, v - 0.02, 0.018 * size, 0.018 * size, eye, 0.8);
      continue;
    }
    at.limb(s, u - wide * 0.3 * b.lids, v, u + wide * 0.3 * b.lids, v, wide * open, wide * open, eye, 0, 0, 0.75);
    at.ball(s, u + gu * 0.036, v + gv * 0.036, wide * 0.5 * open, INK, 0, 0);
    at.ball(s, u + 0.03, v + (gv > 0 ? 0.035 : 0.03), wide * 0.24, PALE, 0, 0, 1.1);
    at.ball(s, o * 0.225, -0.11, 0.036 * size, eye, 0, 0, 0.75);
  }
  s.glow(at.X(0, -0.22), at.Y(0, -0.22), 0.42 * size, eye, glare * open);
}
