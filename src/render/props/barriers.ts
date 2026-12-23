/**
 * What is in the way: beams, slides, her webs, and the lift that comes up after you.
 *
 * All of it is spiked the same way, ink with red points, so that it reads at a
 * glance on every floor and at any speed. What it is made of belongs to the floor.
 */
import { hash } from "../../shared/math.ts";
import { ARENA, BARRIER, WEB } from "../../sim/tuning.ts";
import type { Barrier, Lift } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, INK, PALE, RED } from "../palette.ts";

const vary = (id: number, i: number): number => hash(id * 91.7 + i * 217.3);
const IRON: Rgb = [0.045, 0.043, 0.055];
const EDGE: Rgb = [0.42, 0.43, 0.48];
const WALL = ARENA.HALF_WIDTH;

/** A short thorn: dark where it is rooted, red where it matters. */
function barb(s: ShapeBatch, x: number, y: number, a: number, len: number, hot: number): void {
  const tx = x + Math.cos(a) * len;
  const ty = y + Math.sin(a) * len;
  const mx = x + Math.cos(a) * len * 0.5;
  const my = y + Math.sin(a) * len * 0.5;
  s.limb(x, y, mx, my, 0.12, 0.085, INK, 1.2, 0.3);
  s.limb(mx, my, tx, ty, 0.085, 0.012, RED, 0.9, 0.3, 0.42 + 0.5 * hot);
  s.glow(tx, ty, 0.26, RED, 0.34 + 0.4 * hot);
}

/** The thing itself, from x0 to x1, before it is wrapped. Each floor breaks something of its own. */
function timber(s: ShapeBatch, floor: number, x0: number, x1: number, y: number, id: number, swing: number): void {
  const w = x1 - x0;
  const bar = (dy: number, r: number, c: Rgb = IRON): void => {
    s.limb(x0, y + dy, x1, y + dy, r, r, c, 1, 0.35);
    s.line(x0, y + dy + r * 0.62, x1, y + dy + r * 0.62, 0.035, 0.035, EDGE, 0.7);
  };
  const along = (step: number, f: (x: number, i: number) => void): void => {
    const n = Math.max(1, Math.floor(w / step));
    for (let i = 0; i < n; i++) f(x0 + ((i + 0.5) * w) / n, i);
  };
  switch (floor) {
    case 1:
      // A curtain pole, still with some curtain.
      along(1.5, (x, i) => {
        if (vary(id, i) < 0.4) return;
        const l = 0.8 + vary(id, i + 9) * 1.1;
        const c: Rgb = [0.3, 0.31, 0.35];
        s.limb(x, y - 0.2, x + swing + 0.1, y - l, 0.22, 0.08, c, 0.4, 0, 0, 0.85);
        s.limb(x + 0.3, y - 0.2, x + swing + 0.36, y - l * 0.8, 0.18, 0.05, c, 0.4, 0, 0, 0.85);
      });
      bar(0, 0.24);
      along(1.2, (x) => s.ring(x, y, 0.36, 0.05, EDGE, 0.4));
      break;
    case 2:
      // A meat rail.
      bar(0.12, 0.17);
      bar(-0.2, 0.1);
      along(1.9, (x, i) => {
        if (i % 2) return;
        const k = swing * 1.2;
        s.limb(x, y, x + k, y - 0.95, 0.055, 0.055, IRON, 1.5, 0.8);
        s.limb(x + k, y - 0.95, x + k + 0.3, y - 1.2, 0.055, 0.05, IRON, 1.5, 0.8);
        s.limb(x + k + 0.3, y - 1.2, x + k + 0.46, y - 0.84, 0.05, 0.012, RED, 1, 0.8, 0.5);
      });
      break;
    case 3:
      // An arm of the big chandelier.
      bar(0, 0.2, [0.1, 0.07, 0.045]);
      along(2.1, (x, i) => {
        s.ball(x, y, 0.36, [0.1, 0.07, 0.045], 1, 0.6);
        s.line(x + 0.5, y - 0.2, x + 0.5 + swing, y - 1.1, 0.02, 0.02, EDGE, 0.8);
        for (let k = 0; k < 3; k++) s.ball(x + 0.5 + swing * (0.4 + k * 0.3), y - 0.45 - k * 0.32, 0.1 - k * 0.015, [0.3, 0.27, 0.27], 1.2, 1.6, 0.05 + 0.03 * (i & 1));
      });
      break;
    case 4: {
      // A bough. It broke off, and she wired it back.
      let px = x0;
      let py = y;
      const n = Math.max(3, Math.round(w / 1.1));
      for (let i = 1; i <= n; i++) {
        const nx = x0 + (w * i) / n;
        const ny = i === n ? y : y + (vary(id, i) - 0.5) * 0.44;
        s.limb(px, py, nx, ny, 0.3, 0.28, [0.05, 0.042, 0.036], 0.9, 0.1);
        s.line(px, py + 0.17, nx, ny + 0.17, 0.03, 0.03, EDGE, 0.55);
        if (vary(id, i + 20) > 0.5) {
          const o = vary(id, i + 30) > 0.5 ? 1 : -1;
          s.limb(nx, ny, nx + 0.5, ny + o * 0.95, 0.12, 0.03, [0.05, 0.042, 0.036], 0.9, 0.1);
        }
        px = nx;
        py = ny;
      }
      break;
    }
    case 5:
      // The side of a cot.
      bar(0.3, 0.13);
      bar(-0.3, 0.13);
      along(0.7, (x) => s.limb(x, y - 0.3, x, y + 0.3, 0.07, 0.07, IRON, 1, 0.3));
      break;
    case 6:
      // A beam off the loom, pegged.
      bar(0, 0.36, [0.06, 0.046, 0.036]);
      along(1.1, (x) => {
        s.limb(x, y - 0.5, x, y + 0.5, 0.06, 0.06, [0.09, 0.07, 0.055], 1, 0.3);
        s.line(x + 0.3, y - 0.3, x + 0.42, y + 0.32, 0.03, 0.03, BONE, 0.6);
      });
      break;
    case 7:
      // Girder.
      bar(0.3, 0.12);
      bar(-0.3, 0.12);
      along(0.9, (x, i) => {
        const o = i % 2 ? 1 : -1;
        s.limb(x - 0.42, y - 0.28 * o, x + 0.42, y + 0.28 * o, 0.075, 0.075, IRON, 1, 0.3);
      });
      break;
    default:
      bar(0, 0.32);
      along(1.4, (x) => s.ball(x, y + 0.04, 0.09, EDGE, 0.6, 0.8));
  }
}

/** Where it is held by the wall. */
function bracket(s: ShapeBatch, side: number, y: number): void {
  s.limb(side * (WALL - 0.16), y - 0.85, side * (WALL - 0.16), y + 0.85, 0.22, 0.22, IRON, 1.1, 0.4);
  s.limb(side * (WALL - 0.2), y - 0.75, side * (WALL - 1.3), y - 0.1, 0.13, 0.1, IRON, 1, 0.3);
  for (const o of [-0.58, 0.58]) s.ball(side * (WALL - 0.34), y + o, 0.13, EDGE, 0.8, 1);
}
/** Where it snapped: torn grain, a last bright point, wire let loose. */
function stump(s: ShapeBatch, x: number, y: number, dir: number, id: number, t: number): void {
  for (let i = 0; i < 5; i++) {
    const o = (i - 2) * 0.15;
    const l = 0.35 + vary(id, i + 60) * 0.55;
    s.limb(x - dir * 0.25, y + o, x + dir * l, y + o * 1.5, 0.11, 0.015, IRON, 1.1, 0.4);
  }
  barb(s, x + dir * 0.1, y, dir > 0 ? 0.1 : Math.PI - 0.1, 0.85, 1);
  let px = x;
  let py = y;
  for (let i = 1; i <= 5; i++) {
    const a = i * 0.9 + Math.sin(t * 2 + id) * 0.1;
    const nx = x + dir * (0.3 + Math.sin(a) * 0.32 + i * 0.05);
    const ny = y - i * 0.17 + Math.cos(a) * 0.12;
    s.line(px, py, nx, ny, 0.028, 0.028, EDGE, 0.7);
    px = nx;
    py = ny;
  }
}

function wrapped(s: ShapeBatch, n: Barrier, floor: number, swing: number, hot: number): void {
  const { x0, x1, y, id } = n;
  for (let x = x0 + 0.6; x < x1; x += 1.7) s.shade(x, y, 1.7, 0.42);
  s.glowLine(x0, y, x1, y, 0.85, 0.85, RED, 0.05 + 0.05 * hot);
  timber(s, floor, x0, x1, y, id, swing);
  // Wire, wound round and round, and the thorns in it.
  const count = Math.max(3, Math.round((x1 - x0) / 0.62));
  const step = (x1 - x0) / count;
  for (let i = 0; i < count; i++) {
    const x = x0 + (i + 0.5) * step;
    if (i % 2) s.line(x - step * 0.8, y - 0.42, x + step * 0.8, y + 0.42, 0.035, 0.035, EDGE, 0.75);
    const up = i % 2 ? 1 : -1;
    const lean = (vary(id, i) - 0.5) * 0.7;
    barb(s, x, y + up * 0.26, up * 1.5708 + lean, 0.52 + vary(id, i + 40) * 0.2, hot);
  }
}

function slide(s: ShapeBatch, n: Barrier, floor: number, t: number): void {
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
    bracket(s, d, ry - 0.2);
    s.ball(d * (WALL - 0.5), ry, 0.24, IRON, 1.2, 0.6);
  }
  const swing = -v * 0.5;
  if (floor === 6) {
    // Her shuttle, thread and all.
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
      for (const o of [-1, 1]) barb(s, mid + u * half, n.y + o * h, o * 1.5708 - v * 0.24 * o, 0.46, 0.4);
    }
    for (const d of [-1, 1]) barb(s, mid + d * (half - 0.35), n.y, d > 0 ? 0 : Math.PI, 0.9, 1);
  } else {
    wrapped(s, n, floor, swing, 0.35);
    for (const d of [-1, 1]) stump(s, mid + d * half, n.y, d, n.id + d, t);
  }
  // Hung from it by wheels: they turn as it goes.
  for (const d of [-0.62, 0.62]) {
    const x = mid + d * half;
    s.limb(x, n.y + 0.1, x, ry + 0.2, 0.09, 0.09, IRON, 1.2, 0.5);
    s.ball(x, ry + 0.2, 0.3, IRON, 1.4, 0.7);
    const a = (-mid / 0.3) * 1;
    for (const k of [0, 1.5708]) s.line(x - Math.cos(a + k) * 0.22, ry + 0.2 - Math.sin(a + k) * 0.22, x + Math.cos(a + k) * 0.22, ry + 0.2 + Math.sin(a + k) * 0.22, 0.025, 0.025, EDGE, 0.8);
  }
  // It pushes the air ahead of it, harder the faster it runs.
  const lead = mid + Math.sign(v) * half;
  for (let i = 0; i < 3; i++) s.line(lead - Math.sign(v) * (half * 2 + 0.3 + i * 0.3), n.y + (i - 1) * 0.3, lead - Math.sign(v) * (half * 2 + 0.4 + i * 0.3 + Math.abs(v) * 1.6), n.y + (i - 1) * 0.3, 0.02, 0.01, EDGE, 0.5 * Math.abs(v), 0.4, 0);
  // Where it is making for, faintly: the end of its run.
  if (Math.abs(v) < 0.3) s.glow(Math.sign(mid) * room, ry, 0.9, RED, 0.12);
}

/** Barbed thread, run out from the wall as she passes. */
function web(s: ShapeBatch, n: Barrier, t: number): void {
  const k = Math.min(1, n.age / WEB.SET_TIME);
  const side = n.x0 <= -WALL + 0.01 ? -1 : 1;
  const from = side * WALL;
  const free = side < 0 ? n.x1 : n.x0;
  const to = from + (free - from) * k;
  const hum = Math.sin(t * 34) * 0.05 * Math.max(0, 1 - n.age * 1.4);
  const span = Math.abs(to - from);
  const at = (u: number, l: number): [number, number] => [from + (to - from) * u, n.y + l * 0.3 * (1 - u * 0.4) - Math.sin(u * Math.PI) * 0.18 + hum * Math.sin(u * 9)];
  s.glowLine(from, n.y, to, n.y, 0.7, 0.7, RED, 0.07 * k);
  for (const l of [-1, 0, 1]) {
    let [px, py] = at(0, l);
    for (let i = 1; i <= 8; i++) {
      const [x, y] = at(i / 8, l);
      s.line(px, py, x, y, 0.05, 0.05, BONE, 0.95, 0.12);
      px = x;
      py = y;
    }
  }
  const c = Math.round(span / 0.72);
  for (let i = 0; i < c; i++) {
    const u = (i + 0.6) / Math.max(1, c);
    const [x, y] = at(u, ((i * 2) % 3) - 1);
    const a = vary(n.id, i) * 3.14;
    for (const o of [0, 1.5708, 3.1416, 4.7124]) {
      const l = 0.4 * k;
      s.line(x, y, x + Math.cos(a + o) * l, y + Math.sin(a + o) * l, 0.055, 0.008, RED, 1, 0.35);
    }
    s.glow(x, y, 0.42, RED, 0.38 * k);
  }
  // The free end is tied off up and down the shaft: the gap has an edge.
  if (k >= 1) {
    s.line(free, n.y, free + side * 0.5, n.y + 7, 0.04, 0.02, BONE, 0.8, 0.1, 0);
    s.line(free, n.y, free + side * 0.5, n.y - 5, 0.04, 0.02, BONE, 0.7, 0.1, 0);
    s.ball(free, n.y, 0.16, BONE, 0.6, 0.4);
  }
}

export function drawBarriers(s: ShapeBatch, spars: readonly Barrier[], floor: number, t: number): void {
  for (const n of spars) {
    if (n.kind === "slide") slide(s, n, floor, t);
    else if (n.kind === "web") web(s, n, t);
    else {
      wrapped(s, n, floor, Math.sin(t * 1.3 + n.id) * 0.06, 0);
      for (const d of [-1, 1]) {
        const x = d < 0 ? n.x0 : n.x1;
        if (Math.abs(x) > WALL - 0.05) bracket(s, d, n.y);
        else stump(s, x, n.y, d, n.id, t);
      }
    }
  }
}

/** Its light comes up the shaft well before it does. */
export function drawLift(s: ShapeBatch, n: Lift, floor: number, t: number, bottom: number): void {
  const real = floor === 7;
  const glow: Rgb = real ? [1, 0.74, 0.46] : [1, 0.42, 0.13];
  const rattle = Math.min(1, Math.abs(n.speed) / 6);
  const y = n.y + Math.sin(t * 47) * 0.05 * rattle;
  const lean = Math.sin(t * 5.3) * 0.12 * rattle;
  s.glow(0, y + 1.5, 12, glow, 0.16);
  for (const d of [-1, 1]) s.glowLine(d * 9.3, y - 1, d * 9.3, y + 7, 1.3, 0.3, glow, 0.24);
  if (y < bottom - 1.6) return;

  if (real) {
    // The cage, with its lamp still lit and somebody's luggage.
    s.shade(0, y - 4, 9, 0.6);
    s.glow(0, y - 5, 8, glow, 0.32);
    const lx = Math.sin(t * 2.7) * 1.2 * (0.4 + rattle);
    s.line(0, y - 1.2, lx, y - 3.6, 0.04, 0.04, EDGE, 1);
    s.ball(lx, y - 3.9, 0.42, glow, 0.2, 0, 1.4);
    s.glow(lx, y - 3.9, 2.6, glow, 0.7);
    for (const [x, w, h] of [[-5.6, 1.3, 1.5], [-3.2, 0.8, 1.1], [5.4, 1.5, 1.1]] as const) {
      s.limb(x - w * 0.6, y - 8.6 + h * 0.5, x + w * 0.6, y - 8.6 + h * 0.5, h * 0.6, h * 0.6, [0.08, 0.05, 0.04], 1, 0.3);
      s.line(x - 0.3, y - 8.6 + h * 1.15, x + 0.3, y - 8.6 + h * 1.15, 0.06, 0.06, EDGE, 0.8);
    }
    for (let i = 0; i <= 14; i++) {
      const x = -9.4 + i * 1.343;
      s.limb(x, y - 1, x, y - 10, 0.07, 0.07, IRON, 1.2, 0.4);
      if (i < 14) for (let k = 0; k < 3; k++) {
        s.line(x, y - 1.6 - k * 2.6, x + 1.343, y - 4.2 - k * 2.6, 0.04, 0.04, IRON, 1);
        s.line(x + 1.343, y - 1.6 - k * 2.6, x, y - 4.2 - k * 2.6, 0.04, 0.04, IRON, 1);
      }
    }
    s.limb(-9.5, y - 9.6, 9.5, y - 9.6, 0.5, 0.5, IRON, 1, 0.3);
  } else {
    // A dumbwaiter: shut, and hot inside.
    for (let i = 0; i < 9; i++) {
      const yy = y - 1.7 - i * 1.16;
      s.limb(-9.3, yy, 9.3, yy, 0.6, 0.6, [0.06, 0.045, 0.038], 0.5, 0.25);
      s.glowLine(-8.8, yy - 0.58, 8.8, yy - 0.58, 0.16, 0.16, glow, 0.5 - i * 0.03);
      s.line(-9, yy - 0.58, 9, yy - 0.58, 0.05, 0.05, GOLD, 0.7, 0.6);
    }
  }
  for (const d of [-1, 1]) s.limb(d * 9.45, y - 0.7, d * 9.45, y - 11, 0.4, 0.4, IRON, 1, 0.4);
  s.limb(-9.3, y - 0.85 - lean, 9.3, y - 0.85 + lean, 0.46, 0.46, IRON, 1.1, 0.5);
  s.line(-9.3, y - 0.5 - lean, 9.3, y - 0.5 + lean, 0.05, 0.05, EDGE, 0.9);
  s.glowLine(-9, y - 0.2, 9, y - 0.2, 0.9, 0.9, RED, 0.1);
  if (real) for (const x of [-4.6, 4.2]) {
    // Winding gear on the roof, going round.
    const a = t * n.speed * 0.4;
    s.ring(x, y - 0.25, 0.8, 0.12, EDGE, 0.7);
    s.ball(x, y - 0.25, 0.68, IRON, 1.1, 0.4);
    for (let i = 0; i < 6; i++) s.line(x, y - 0.25, x + Math.cos(a + i * 1.047) * 0.74, y - 0.25 + Math.sin(a + i * 1.047) * 0.74, 0.06, 0.06, EDGE, 0.6);
  }
  // Wreckage. Nothing about this roof is for standing on.
  for (let i = 0; i < 27; i++) {
    const x = -9.2 + i * 0.708;
    const a = 1.5708 + (vary(7, i) - 0.5) * 1.3;
    const l = 0.75 + vary(8, i) * 0.65;
    if (!real && i % 3 === 0) {
      // Blades and hooks.
      const hx = x + Math.cos(a) * 0.9;
      const hy = y - 0.5 + Math.sin(a) * 0.9;
      s.limb(x, y - 0.6, hx, hy, 0.09, 0.07, IRON, 1.4, 1);
      s.limb(hx, hy, hx + 0.4, hy + 0.12, 0.07, 0.05, IRON, 1.4, 1);
      s.limb(hx + 0.4, hy + 0.12, hx + 0.52, hy - 0.3, 0.05, 0.01, RED, 1, 0.8, 0.8);
      s.glow(hx + 0.52, hy - 0.3, 0.3, RED, 0.5);
    } else barb(s, x, y - 0.55, a, l, 0.5);
  }
  if (n.stallTime > 0) s.glowLine(-9, y, 9, y, 1.4, 1.4, mix3(RED, PALE, 0.2), 0.12 * Math.min(1, n.stallTime));
}
