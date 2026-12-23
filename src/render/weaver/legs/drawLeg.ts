import { distance } from "../../../shared/math.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { GOLD, INK, RED } from "../../palette.ts";
import type { Pair } from "../anatomy.ts";

const HORN = mix3(INK, [0.42, 0.39, 0.36], 0.8);
/** Thickness at each joint and halfway between them, hip to claw. */
const GIRTH = [0.36, 0.4, 0.25, 0.215, 0.125, 0.092] as const;
const POINT = 0.03;

/** Where a joint is hurt, how it shines, and whether the end of it is a weapon. */
export interface LegLook {
  hurt: number;
  flash: number;
  claw: number;
  side: number;
  size: number;
  /** How firmly the hooks at the end are closed on something. */
  grip: number;
  rope: boolean;
}

export function drawLeg(s: ShapeBatch, hip: Pair, knee: Pair, ankle: Pair, fx: number, fy: number, o: LegLook): void {
  const { hurt, flash, claw, side, size } = o;
  const [hx, hy] = hip;
  const [kx, ky] = knee;
  const [ax, ay] = ankle;
  // A continuous curve through the joints, bowed like bone rather than pipe.
  const bow = (x0: number, y0: number, x1: number, y1: number, b: number): [number, number] => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    return [(x0 + x1) / 2 - dy * b * side, (y0 + y1) / 2 + dx * b * side];
  };
  const m1 = bow(hx, hy, kx, ky, 0.055);
  const m2 = bow(kx, ky, ax, ay, 0.075);
  const m3 = bow(ax, ay, fx, fy, -0.05);
  const ctl: Pair[] = [[hx, hy], m1, [kx, ky], m2, [ax, ay], m3, [fx, fy]];
  const rad = [...GIRTH, POINT - claw * 0.014];
  const at = (i: number): Pair => ctl[Math.max(0, Math.min(6, i))] as Pair;
  let px = hx;
  let py = hy;
  let pr = (rad[0] as number) * size;
  const N = 4;
  for (let i = 0; i < 6; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const tight = i === 1 || i === 2 ? 0.34 : 0.42;
    for (let j = 1; j <= N; j++) {
      const u = j / N;
      const u2 = u * u;
      const u3 = u2 * u;
      const h1 = 2 * u3 - 3 * u2 + 1;
      const h2 = -2 * u3 + 3 * u2;
      const h3 = u3 - 2 * u2 + u;
      const h4 = u3 - u2;
      const x = h1 * p1[0] + h2 * p2[0] + h3 * (p2[0] - p0[0]) * tight + h4 * (p3[0] - p1[0]) * tight;
      const y = h1 * p1[1] + h2 * p2[1] + h3 * (p2[1] - p0[1]) * tight + h4 * (p3[1] - p1[1]) * tight;
      const r = ((rad[i] as number) + ((rad[i + 1] as number) - (rad[i] as number)) * u) * size;
      const needle = i === 5 || (i === 4 && j > 2) ? Math.min(1, (i - 4 + u) * 0.8) : 0;
      const c = needle > 0 ? mix3(INK, mix3([0.3, 0.28, 0.26], RED, claw), needle) : INK;
      s.tube(px, py, x, y, pr, r, c, 1.0, 0.45, needle * (0.05 + claw * 2.2));
      if (i < 4 && (i * N + j) % 2 === 0) {
        // Sparse bristles, longest mid-limb.
        const dx = x - px;
        const dy = y - py;
        const d = distance(dx, dy) || 1;
        for (const q of [1, -1]) {
          const nx = (-dy / d) * q;
          const ny = (dx / d) * q;
          s.line(x + nx * r * 0.8, y + ny * r * 0.8, x + nx * (r + 0.2) + (dx / d) * 0.2, y + ny * (r + 0.2) + (dy / d) * 0.2, 0.02, 0.006, [0.07, 0.075, 0.09], 0.85 * size);
        }
      }
      px = x;
      py = y;
      pr = r;
    }
  }
  if (claw < 0.05 && o.grip > 0.1) drawHooks(s, fx, fy, side, o.grip, o.rope);
  if (claw > 0.05) s.glowLine(ax, ay, fx, fy, 0.62, 0.3, RED, claw * 0.5);
  if (hurt > 0.01 || flash > 0.01) drawCracks(s, kx, ky, [m1, m2], hurt, flash, side);
}

/** Paired hooks: shut round her line, or dug into the stone. */
function drawHooks(s: ShapeBatch, fx: number, fy: number, side: number, g: number, rope: boolean): void {
  for (const q of [-1, 1]) {
    if (rope) {
      s.limb(fx + side * 0.24, fy + q * 0.13 + 0.08, fx - side * 0.17 * g, fy + q * 0.13, 0.06, 0.045, HORN, 1, 0.5, 0.04);
      s.limb(fx - side * 0.17 * g, fy + q * 0.13, fx - side * 0.05, fy + q * 0.13 - 0.16, 0.045, 0.015, HORN, 1, 0.5, 0.04);
    } else {
      const open = 0.21 - 0.05 * g;
      s.limb(fx - side * 0.1, fy, fx + side * 0.06, fy + q * open, 0.05, 0.03, HORN, 1, 0.5, 0.05);
      s.limb(fx + side * 0.06, fy + q * open, fx + side * 0.19, fy + q * open * 0.7, 0.03, 0.01, HORN, 1, 0.5, 0.05);
    }
  }
}

/** Split chitin at the knee: light, not lightning. */
function drawCracks(s: ShapeBatch, kx: number, ky: number, bones: readonly Pair[], hurt: number, flash: number, side: number): void {
  const g = Math.min(1.8, hurt * 1.1 + flash * 1.8);
  const reach = 0.3 + hurt * 0.75;
  for (const [ox, oy] of bones) {
    const dx = (ox - kx) * reach;
    const dy = (oy - ky) * reach;
    const d = distance(dx, dy) || 1;
    let qx = kx;
    let qy = ky;
    for (let i = 1; i <= 7; i++) {
      const u = i / 7;
      const j = Math.sin(i * 23.7 + side * 3) * 0.085 * (1 - u * 0.4);
      const nx = kx + dx * u - (dy / d) * j;
      const ny = ky + dy * u + (dx / d) * j;
      const w0 = 0.05 * (1 - (i - 1) / 7);
      s.line(qx, qy, nx, ny, w0, w0 * 0.75, GOLD, g, 0.6);
      if (i % 3 === 1) s.line(nx, ny, nx - (dy / d) * j * 2.6 + dx * 0.05, ny + (dx / d) * j * 2.6 + dy * 0.05, 0.018, 0.004, GOLD, g * 0.8, 0.6);
      qx = nx;
      qy = ny;
    }
  }
  s.glow(kx, ky, 1.15, GOLD, g * 0.34);
}

/** What is left when one has gone. `glow` is how lately. */
export function drawStump(s: ShapeBatch, [hx, hy]: Pair, side: number, angle: number, glow: number): void {
  const ex = hx + (side * 0.55 * Math.cos(angle) - 0.12 * Math.sin(angle));
  const ey = hy + (side * 0.55 * Math.sin(angle) + 0.12 * Math.cos(angle));
  s.limb(hx, hy, ex, ey, 0.34, 0.24, INK, 1, 0.3);
  if (glow <= 0) return;
  s.ball(ex, ey, 0.17, GOLD, 0, 0, glow * 1.4);
  s.glow(ex, ey, 0.9, GOLD, glow * 0.5);
}
