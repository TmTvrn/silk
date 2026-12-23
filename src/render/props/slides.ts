/** A length of beam on wheels, going from wall to wall. */
import { BARRIER } from "../../sim/tuning.ts";
import type { Barrier } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, RED } from "../palette.ts";
import { drawBeam } from "./beams.ts";
import { EDGE, IRON, WALL, drawBarb, drawBracket, drawBreak } from "./ironwork.ts";

const LOOM = 6;

export function drawSlide(s: ShapeBatch, n: Barrier, floor: number, t: number): void {
  const half = (n.x1 - n.x0) / 2;
  const mid = (n.x0 + n.x1) / 2;
  const room = WALL - half;
  const phase = n.age * BARRIER.SLIDE_RATE;
  const v = Math.cos(phase);
  // The track it runs on goes all the way across, so you can see where it can be.
  const ry = n.y + 0.62;
  s.limb(-WALL, ry, WALL, ry, 0.1, 0.1, IRON, 1.3, 0.7);
  s.line(-WALL, ry + 0.07, WALL, ry + 0.07, 0.03, 0.03, EDGE, 0.9);
  for (let x = -9; x <= 9; x += 2) s.limb(x, ry, x, ry + 0.34, 0.07, 0.05, IRON, 1, 0.4);
  for (const d of [-1, 1]) {
    drawBracket(s, d, ry - 0.2);
    s.ball(d * (WALL - 0.5), ry, 0.24, IRON, 1.2, 0.6);
  }
  const swing = -v * 0.5;
  if (floor === LOOM) drawShuttle(s, n, phase);
  else {
    drawBeam(s, n, floor, swing, 0.35);
    for (const d of [-1, 1]) drawBreak(s, mid + d * half, n.y, d, n.id + d, t);
  }
  // Hung from it by wheels: they turn as it goes.
  for (const d of [-0.62, 0.62]) {
    const x = mid + d * half;
    s.limb(x, n.y + 0.1, x, ry + 0.2, 0.09, 0.09, IRON, 1.2, 0.5);
    s.ball(x, ry + 0.2, 0.3, IRON, 1.4, 0.7);
    const a = -mid / 0.3;
    for (const k of [0, 1.5708]) s.line(x - Math.cos(a + k) * 0.22, ry + 0.2 - Math.sin(a + k) * 0.22, x + Math.cos(a + k) * 0.22, ry + 0.2 + Math.sin(a + k) * 0.22, 0.025, 0.025, EDGE, 0.8);
  }
  // It pushes the air ahead of it, harder the faster it runs.
  const lead = mid + Math.sign(v) * half;
  for (let i = 0; i < 3; i++) s.line(lead - Math.sign(v) * (half * 2 + 0.3 + i * 0.3), n.y + (i - 1) * 0.3, lead - Math.sign(v) * (half * 2 + 0.4 + i * 0.3 + Math.abs(v) * 1.6), n.y + (i - 1) * 0.3, 0.02, 0.01, EDGE, 0.5 * Math.abs(v), 0.4, 0);
  // Where it is making for, faintly: the end of its run.
  if (Math.abs(v) < 0.3) s.glow(Math.sign(mid) * room, ry, 0.9, RED, 0.12);
}

/** On her own floor it is her shuttle, thread and all. */
function drawShuttle(s: ShapeBatch, n: Barrier, phase: number): void {
  const half = (n.x1 - n.x0) / 2;
  const mid = (n.x0 + n.x1) / 2;
  const v = Math.cos(phase);
  for (let x = n.x0 + 0.6; x < n.x1; x += 1.7) s.shade(x, n.y, 1.7, 0.42);
  s.line(n.x0, n.y, -WALL, n.y + 0.1, 0.03, 0.03, BONE, 0.85);
  const wood: Rgb = [0.09, 0.062, 0.044];
  s.limb(mid - half * 0.55, n.y, mid + half * 0.55, n.y, 0.5, 0.5, wood, 1, 0.5);
  s.limb(mid - half * 0.5, n.y, n.x0, n.y, 0.48, 0.07, wood, 1, 0.5);
  s.limb(mid + half * 0.5, n.y, n.x1, n.y, 0.48, 0.07, wood, 1, 0.5);
  s.spool(mid - half * 0.46, n.y, mid + half * 0.46, n.y, 0.4, BONE, phase * 0.8, 0, 0, 0);
  s.glowLine(n.x0, n.y, n.x1, n.y, 0.9, 0.9, RED, 0.07);
  const c = Math.round(half * 2.6);
  for (let i = 0; i < c; i++) {
    const u = ((i + 0.5) / c) * 2 - 1;
    const h = 0.44 * Math.min(1, (1 - Math.abs(u)) * 2.2 + 0.2);
    for (const o of [-1, 1]) drawBarb(s, mid + u * half, n.y + o * h, o * 1.5708 - v * 0.24 * o, 0.46, 0.4);
  }
  for (const d of [-1, 1]) drawBarb(s, mid + d * (half - 0.35), n.y, d > 0 ? 0 : Math.PI, 0.9, 1);
}
