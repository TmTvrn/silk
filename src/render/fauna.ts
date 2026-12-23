/**
 * What lives in the shaft with you. They share one vocabulary: ink bodies, and
 * long quills with red tips on every surface that must not be touched.
 */
import type { Brood, Cocoon, Dir, Lantern, Patch, Thorn } from "../sim/types.ts";
import { ARENA, LANTERN } from "../sim/tuning.ts";
import { BONE, GOLD, INK, PALE, RED, mix3 } from "./palette.ts";
import type { Rgb, Shapes } from "./shapes.ts";

/** A steady pseudo-random number in 0..1 for a creature's id. */
const vary = (id: number, i: number): number => {
  const v = Math.sin(id * 127.1 + i * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** One curved spine: dark at the root, hot at the point. */
function quill(s: Shapes, x: number, y: number, a: number, len: number, bend: number, hot: number): void {
  const mx = x + Math.cos(a) * len * 0.55;
  const my = y + Math.sin(a) * len * 0.55;
  const tx = mx + Math.cos(a + bend) * len * 0.45;
  const ty = my + Math.sin(a + bend) * len * 0.45;
  s.tube(x, y, mx, my, 0.115, 0.07, INK, 1.5, 0.5);
  s.limb(mx, my, tx, ty, 0.07, 0.012, mix3(INK, RED, 0.25 + 0.5 * hot), 1.3, 0.4, 0.5 * hot);
  const ux = mx + (tx - mx) * 0.4;
  const uy = my + (ty - my) * 0.4;
  s.line(ux, uy, tx, ty, 0.03, 0.012, RED, 0.55 + 0.45 * hot, 0.7);
  s.glow(tx, ty, 0.2 + 0.16 * hot, RED, 0.28 + 0.5 * hot);
}

/**
 * A spiked crawler. (nx, ny) points off whatever it is standing on; `near` is
 * 0..1 as you come within reach, and raises its quills.
 */
export function drawThorn(s: Shapes, x: number, y: number, nx: number, ny: number, side: Dir, id: number, t: number, near: number): void {
  const fx = -ny * side;
  const fy = nx * side;
  const px = (u: number, v: number): number => x + fx * u + nx * v;
  const py = (u: number, v: number): number => y + fy * u + ny * v;
  const face = Math.atan2(ny, nx);
  const turn = Math.sign(nx * fy - ny * fx) || 1;
  const breath = Math.sin(t * 2.6 + id) * 0.5 + 0.5;
  const raise = 0.86 + 0.06 * breath + 0.16 * near;

  s.shade(px(0, 0.6), py(0, 0.6), 1.9, 0.5);
  for (let i = 0; i < 6; i++) {
    const u = -0.8 + (i % 3) * 0.72;
    const step = Math.sin(t * 11 + i * 2.1 + (i > 2 ? Math.PI : 0));
    const o = i > 2 ? 0.34 : -0.26;
    s.limb(px(u, 0.34), py(u, 0.34), px(u + o * 1.3, 0.62), py(u + o * 1.3, 0.62), 0.085, 0.07, INK, 1.2, 0.3);
    s.limb(px(u + o * 1.3, 0.62), py(u + o * 1.3, 0.62), px(u + o * 2.1 + step * 0.13, 0.02), py(u + o * 2.1 + step * 0.13, 0.02), 0.07, 0.025, INK, 1.2, 0.3);
  }
  // Quills behind the shell, then the shell, then the ones that lean at you.
  const fan = (i: number, n: number, back: boolean): void => {
    const u = (i / (n - 1)) * 2 - 1;
    const len = ((back ? 1.18 : 0.86) - u * u * 0.26 + (vary(id, i) - 0.5) * 0.2) * raise;
    const a = face + turn * (u * (back ? 1.02 : 0.72) + (vary(id, i + 9) - 0.5) * 0.12);
    quill(s, px(u * 0.74, 0.52 - u * u * 0.12), py(u * 0.74, 0.52 - u * u * 0.12), a, len, -turn * u * 0.24, 0.3 + 0.7 * near);
  };
  for (let i = 0; i < 7; i++) fan(i, 7, true);
  const plate: readonly (readonly [number, number, number])[] = [[-0.98, 0.26, 0.26], [-0.62, 0.34, 0.4], [-0.16, 0.38, 0.48], [0.34, 0.37, 0.45], [0.76, 0.32, 0.36]];
  for (const [u, v, r] of plate) {
    s.ball(px(u, v), py(u, v), r, INK, 1.35, 0.55);
    s.line(px(u + r * 0.55, v - r * 0.5), py(u + r * 0.55, v - r * 0.5), px(u + r * 0.5, v + r * 0.74), py(u + r * 0.5, v + r * 0.74), 0.018, 0.018, [0.2, 0.2, 0.24], 0.55);
  }
  s.ball(px(1.12, 0.3), py(1.12, 0.3), 0.25, INK, 1.3, 0.6);
  for (const v of [0.24, 0.42]) s.ball(px(1.27, v), py(1.27, v), 0.05, RED, 0, 0, 1.5);
  for (let i = 0; i < 4; i++) fan(i, 4, false);
}

export function drawThorns(s: Shapes, thorns: readonly Thorn[], you: { x: number; y: number }): void {
  for (const n of thorns) {
    const near = Math.max(0, 1 - Math.hypot(n.side * ARENA.W - you.x, n.y - you.y) / 8);
    drawThorn(s, n.side * ARENA.W, n.y, -n.side, 0, n.side, n.id, n.t, near);
  }
}

/** A paper-bellied grub on moth wings, lit from inside. `load` is how tight your line is, 0 when nobody holds it. */
export function drawLantern(s: Shapes, b: Lantern, t: number, held: boolean, load: number): void {
  const R = LANTERN.R;
  const { x, y } = b;
  const work = held ? 1 : 0;
  const beat = Math.sin(t * (held ? 58 : 34) + b.sway);
  const lit = 0.66 + 0.08 * Math.sin(t * 3.1 + b.sway) + 0.16 * load;

  s.glow(x, y, 3.4, GOLD, 0.16 + 0.2 * load);
  // Wings: each stroke drawn as a fan of veins, soft where it moves fastest.
  for (const o of [-1, 1]) {
    for (const [len, lift, w] of [[2.0, 0.62, 1], [1.35, 0.05, 0.75]] as const) {
      for (let g = 0; g < 2; g++) {
        const swing = lift + (beat * (g ? -1 : 1)) * (0.34 + 0.12 * work);
        for (let i = 0; i < 5; i++) {
          const a = swing + (i - 2) * 0.115;
          const r = len * (1 - Math.abs(i - 1.6) * 0.07);
          const ex = x + o * (0.2 + Math.cos(a) * r);
          const ey = y + 0.72 + Math.sin(a) * r;
          s.limb(x + o * 0.2, y + 0.72, ex, ey, 0.03, 0.13 * w, mix3(BONE, GOLD, 0.25), 0.3, 0, 0.12, g ? 0.12 : 0.3);
          if (!g) s.line(x + o * 0.2, y + 0.72, ex, ey, 0.02, 0.008, BONE, 0.5);
        }
      }
    }
  }
  s.shade(x, y, 1.6, 0.45);
  // Legs tucked under, trailing a little.
  for (let i = 0; i < 6; i++) {
    const u = (i - 2.5) / 2.5;
    const k = Math.sin(t * 5 + i * 1.7) * 0.07;
    s.limb(x + u * 0.42, y - 0.72, x + u * 0.66 + k, y - 1.12, 0.045, 0.035, INK, 1.1, 0.2);
    s.limb(x + u * 0.66 + k, y - 1.12, x + u * 0.5 + k * 2, y - 1.42, 0.035, 0.01, INK, 1.1, 0.2);
  }
  const paper: Rgb = mix3([0.86, 0.47, 0.17], [0.95, 0.58, 0.22], load);
  s.ball(x, y, R * 0.94, paper, 0.5, 0.08, lit * 0.62);
  s.glow(x, y - 0.08, 0.8, mix3(GOLD, PALE, 0.3 + 0.2 * load), 0.42 + 0.16 * load);
  // Ribs of a paper lantern.
  for (let k = -3; k <= 3; k++) {
    const w = Math.sin(k * 0.46) * R * 0.95;
    let ax = x;
    let ay = y + R * 0.9;
    for (let i = 1; i <= 8; i++) {
      const v = Math.PI * (i / 8);
      const cx = x + w * Math.sin(v);
      const cy = y + Math.cos(v) * R * 0.9;
      s.line(ax, ay, cx, cy, 0.022, 0.022, [0.16, 0.07, 0.03], 0.62);
      ax = cx;
      ay = cy;
    }
  }
  s.limb(x - 0.24, y - 0.86, x + 0.24, y - 0.86, 0.13, 0.13, INK, 1.2, 0.4);
  s.limb(x - 0.3, y + 0.84, x + 0.3, y + 0.84, 0.17, 0.17, INK, 1.2, 0.4);
  s.ball(x, y + 1.08, 0.27, INK, 1.3, 0.5);
  for (const o of [-1, 1]) {
    s.ball(x + o * 0.12, y + 1.13, 0.05, PALE, 0, 0, 0.9);
    s.line(x + o * 0.1, y + 1.28, x + o * 0.36, y + 1.66, 0.022, 0.016, INK, 1);
    s.line(x + o * 0.36, y + 1.66, x + o * 0.66, y + 1.7 + beat * 0.03, 0.016, 0.03, BONE, 0.7);
  }
  if (b.roost) {
    // Still hung up by its hook, dozing.
    s.line(x, y + 1.35, x, y + 13, 0.05, 0.03, INK, 0.95, 0, 0.2);
    s.line(x + 0.04, y + 1.6, x + 0.04, y + 9, 0.016, 0.016, BONE, 0.55, 0, 0);
    s.ring(x, y + 1.6, 0.2, 0.05, BONE, 0.5);
  }
  if (b.spike !== 0) {
    // Armour down one side: a shield of plates, bristling.
    const c = b.spike > 0 ? 0 : Math.PI;
    for (let i = 0; i < 7; i++) {
      const u = (i - 3) / 3;
      const a = c + u * 1.24;
      quill(s, x + Math.cos(a) * R * 0.9, y + Math.sin(a) * R * 0.9, a, 0.92 - u * u * 0.2 + (vary(b.id, i) - 0.5) * 0.14, u * 0.2, 0.55 + 0.25 * Math.sin(t * 4 + i));
    }
    for (let i = 0; i < 6; i++) {
      const a = c + ((i - 2.5) / 2.5) * 1.2;
      s.ball(x + Math.cos(a) * R * 0.84, y + Math.sin(a) * R * 0.84, 0.32, INK, 1.35, 0.55);
    }
  }
}

/** The sheen of wet silk: cooler than you are, so it is never mistaken for you. */
export const WET: Rgb = [0.62, 0.74, 0.74];

/** Slime on brick: soaked into the wall and slowly running down it. */
export function drawPatch(s: Shapes, p: Patch): void {
  s.shade(p.side * ARENA.W, p.y - 0.2, 1.7, 0.4);
  s.slime(p.side * ARENA.W, p.y, -p.side, vary(p.id, 1) * 40, p.t, Math.min(1, p.t * 6), WET);
}

export function drawBrood(s: Shapes, brood: readonly Brood[]): void {
  for (const b of brood) {
    s.line(b.x, b.y + 0.3, b.x + Math.sin(b.t) * 0.1, Math.max(31, b.y + 8), 0.022, 0.018, BONE, 0.5);
    const kick = Math.sin(b.t * 9);
    for (let i = 0; i < 8; i++) {
      const o = i < 4 ? -1 : 1;
      const p = i % 4;
      const a = 0.75 - p * 0.55 + kick * 0.09 * (p % 2 ? 1 : -1);
      const kx = b.x + o * (0.5 + Math.cos(a) * 0.32);
      const ky = b.y + Math.sin(a) * 0.62 + 0.24;
      s.limb(b.x + o * 0.2, b.y, kx, ky, 0.065, 0.045, INK, 1.2, 0.2);
      s.limb(kx, ky, kx + o * 0.2, ky - 0.62, 0.045, 0.012, INK, 1.2, 0.2);
    }
    s.ball(b.x, b.y + 0.38, 0.44, INK, 1.1, 0.7);
    s.ball(b.x, b.y - 0.12, 0.27, INK, 1.1, 0.6);
    for (const o of [-1, 1]) s.ball(b.x + o * 0.1, b.y - 0.24, 0.05, RED, 0, 0, 1.6);
  }
}

/**
 * One of the other twenty-four, put away. A small face, and something warm
 * still going on inside. `near` is 0..1 as you come up to it.
 */
export function drawCocoon(s: Shapes, c: Cocoon, t: number, near: number): void {
  const breath = Math.sin(t * 1.5 + c.id * 1.7);
  const turn = Math.sin(t * 0.7 + c.id * 2.3) * 0.1;
  const { y } = c;
  const x = c.x + turn * 0.5;
  // Hung by one thread, from out of sight.
  s.line(x, y + 0.9, c.x, y + 13, 0.032, 0.02, BONE, 0.75, 0.05, 0);
  if (c.open) {
    const dull: Rgb = [0.4, 0.37, 0.34];
    s.shade(x, y, 1.1, 0.35);
    s.limb(x, y + 0.75, x, y + 0.45, 0.16, 0.34, dull, 0.5, 0);
    for (const o of [-1, 1]) {
      s.limb(x + o * 0.2, y + 0.5, x + o * 0.46, y - 0.3, 0.2, 0.17, dull, 0.5, 0);
      s.limb(x + o * 0.46, y - 0.3, x + o * (0.3 + turn), y - 0.85, 0.17, 0.05, dull, 0.5, 0);
      s.line(x + o * 0.3, y - 0.8, x + o * 0.55 + turn, y - 1.4, 0.022, 0.012, BONE, 0.6);
    }
    s.glow(x, y - 0.1, 0.6, GOLD, 0.05);
    return;
  }
  const r = 0.62 * (1 + breath * 0.035);
  s.shade(x, y, 1.5, 0.45);
  s.glow(x, y, 2.3, GOLD, 0.13 + 0.05 * breath + 0.2 * near);
  const silk = mix3([0.66, 0.58, 0.47], GOLD, 0.12 + 0.2 * near);
  s.limb(x, y + 0.92, x, y + 0.5, 0.13, r * 0.78, silk, 0.6, 0.05, 0.1);
  s.limb(x, y + 0.42, x + turn, y - 0.42, r, r * 0.86, silk, 0.6, 0.05, 0.12 + 0.05 * breath + 0.14 * near);
  s.limb(x + turn, y - 0.5, x + turn * 1.5, y - 1.08, r * 0.78, 0.14, silk, 0.6, 0.05, 0.1);
  for (let i = 0; i < 7; i++) {
    const v = 0.62 - i * 0.26;
    const w = r * Math.sqrt(Math.max(0.05, 1 - Math.pow((v + 0.05) / 1.12, 2))) * 0.96;
    if (i === 1 || i === 2) continue;
    s.line(x - w, y + v - 0.05, x + turn * 0.4, y + v - 0.13, 0.026, 0.026, [0.26, 0.21, 0.16], 0.75);
    s.line(x + turn * 0.4, y + v - 0.13, x + w, y + v + 0.05, 0.026, 0.026, [0.26, 0.21, 0.16], 0.75);
  }
  // The face, where the wrapping stops. It looks round when it hears you.
  const fx = x + turn * 1.4;
  s.ball(fx, y + 0.28, 0.4, [0.13, 0.09, 0.07], 0.2, 0);
  s.ball(fx, y + 0.24, 0.33, [0.86, 0.79, 0.68], 0.5, 0.1, 0.14 + 0.1 * near);
  const awake = near > 0.35 && Math.sin(t * 0.9 + c.id) > -0.96;
  for (const o of [-1, 1]) {
    if (awake) s.ball(fx + o * 0.13, y + 0.27, 0.06, [0.02, 0.015, 0.02], 0, 0.8);
    else s.line(fx + o * 0.13 - 0.055, y + 0.25, fx + o * 0.13 + 0.055, y + 0.25, 0.022, 0.022, [0.05, 0.03, 0.03], 1);
  }
}

/** A small moth. `spread` 0 folded, 1 open; `beat` is 0..1 through its stroke. */
export function drawMoth(s: Shapes, x: number, y: number, scale: number, spread: number, beat: number, alpha: number): void {
  const flap = (0.35 + 0.65 * beat) * spread;
  const fore: Rgb = [0.92, 0.82, 0.66];
  const hind: Rgb = [0.66, 0.52, 0.38];
  for (const o of [-1, 1]) {
    for (const [a, l, w, c] of [[-0.55, 0.95, 0.3, hind], [0.62, 1.3, 0.26, fore], [0.3, 1.25, 0.3, fore]] as const) {
      const ex = x + o * Math.cos(a) * l * flap * scale;
      const ey = y + Math.sin(a) * l * scale * (0.6 + 0.4 * spread);
      s.limb(x + o * 0.05 * scale, y, ex, ey, 0.07 * scale, w * scale, c, 0.35, 0, 0.16, alpha);
    }
    s.ball(x + o * 0.8 * flap * scale, y + 0.42 * scale, 0.1 * scale, [0.2, 0.1, 0.06], 0, 0, 0, alpha);
    s.line(x + o * 0.05 * scale, y + 0.4 * scale, x + o * 0.36 * scale, y + 0.78 * scale, 0.03 * scale, 0.02 * scale, fore, alpha);
  }
  s.limb(x, y + 0.32 * scale, x, y - 0.55 * scale, 0.16 * scale, 0.08 * scale, [0.8, 0.7, 0.56], 0.4, 0, 0.12, alpha);
}
