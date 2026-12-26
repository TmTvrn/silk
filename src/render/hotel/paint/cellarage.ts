/** What a cellar is furnished with: boilers and their pipes, coal, wine, and thread that has nobody at either end of it. */
import type { Ink, Pad, Pts } from "./pad.ts";
import type { Pigment } from "./pigments.ts";
import { BRASS, COPPER, GLASS, IRON, LINEN, OAK, RUST, SHELL, SILK, SLATE, SOOT, TERRACOTTA, VERDIGRIS } from "./pigments.ts";
import { shine } from "./ornaments.ts";
import { DARK } from "./sizes.ts";

/** Round, wherever it goes: a collar at every bend, and it sweats at the collars. */
export function pipe(p: Pad, way: Pts, w: number, t: Pigment, a: number): void {
  p.at(0.14, 0.2, () => p.line(way, w * 1.15, { a: 0.02 }, 0.4, false));
  p.line(way, w, { h: 0.5, a: a * 0.6, e: 0, t });
  p.at(-w * 0.07, -w * 0.07, () => p.line(way, w * 0.66, { h: 0.7, a }));
  p.at(-w * 0.2, -w * 0.2, () => p.line(way, w * 0.16, { h: 0.9, a: a * 1.9 }));
  way.forEach(([x, y], i) => {
    const [u, v] = way[i ? i - 1 : 1] ?? [x, y];
    const down = Math.abs(v - y) > Math.abs(u - x);
    const long = Math.hypot(u - x, v - y);
    for (const k of i ? [0.7 / long, 0.5] : [0.7 / long]) {
      const [cx, cy] = [x + (u - x) * k, y + (v - y) * k];
      p.rect(cx - (down ? w * 0.74 : 0.13), cy - (down ? 0.13 : w * 0.74), down ? w * 1.48 : 0.26, down ? 0.26 : w * 1.48, { h: 0.88, a: a * 1.15, e: 0, t });
      for (const o of [-0.5, 0.5]) p.oval(cx + (down ? o * w * 1.2 : 0), cy + (down ? 0 : o * w * 1.2), 0.055, 0.055, { h: 1, a: a * 2 });
      p.stain(cx, cy + 0.7, 0.4, 1, VERDIGRIS, 0.6);
    }
  });
}

/** The dial on the front of each, from its middle and by its size; and the two little windows. The needle and the fire are in `life/cellar.ts`. */
export const GAUGE = { up: 0.42, r: 0.2 } as const;
export const DOOR = { up: -0.36, r: 0.34 } as const;
export const PANES = { out: 0.46, up: 0.18, r: 0.1 } as const;

/** The great round front of one. It cannot help its expression. */
export function boiler(p: Pad, x: number, y: number, r: number, lit: number): void {
  p.wash("C", x, y + r * 0.5, r * 1.7, r * 1.4, 0, 0.75);
  // Its feet, and the plinth under them.
  p.rect(x - r * 0.95, y + r * 1.02, r * 1.9, 0.5, { h: 0.75, a: 0.22, t: SLATE });
  for (const s of [-1, 1]) p.poly([[x + s * r * 0.42, y + r * 0.7], [x + s * r * 0.84, y + r * 0.5], [x + s * r * 0.8, y + r * 1.04], [x + s * r * 0.5, y + r * 1.04]], { h: 0.7, a: 0.2, t: IRON });
  const face = new Path2D();
  face.arc(x, y, r, 0, 7);
  p.fill(face, { h: 0.66, a: 0.27, e: 0, t: IRON });
  p.within(face, () => {
    p.wash("C", x - r * 0.4, y - r * 0.55, r * 0.95, r * 0.7, 0.9, 0.3);
    p.wash("C", x + r * 0.4, y + r * 0.8, r * 1.2, r * 0.8, 0, 0.6);
    p.wash("H", x, y, r * 1.1, r * 1.1, 0.95, 0.6);
    for (let i = 0; i < 9; i++) p.stain(x + p.rng.range(-1, 1) * r * 0.8, y + p.rng.range(-0.7, 0.9) * r, r * p.rng.range(0.1, 0.24), r * p.rng.range(0.2, 0.5), i % 3 ? RUST : SOOT, 0.7);
    // Plates, lapped, with a seam across.
    p.line([[x - r, y + r * 0.02], [x + r, y + r * 0.02]], 0.08, { h: 0.3, a: 0.12 }, 0.8);
    p.line([[x - r, y + r * 0.05], [x + r, y + r * 0.05]], 0.04, { h: 1, a: 0.44 }, 0.7);
  });
  p.hoop(x, y, r * 0.95, r * 0.95, r * 0.13, { h: 0.85, a: 0.25, t: IRON });
  p.hoop(x, y, r * 1.01, r * 1.01, 0.06, { h: 1, a: 0.42 });
  p.hoop(x, y, r * 0.88, r * 0.88, 0.05, { h: 0.3, a: 0.1 });
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    p.oval(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, 0.12, 0.12, { h: 1, a: 0.4, t: IRON });
  }
  // The fire, and the door of it, which has not been shut since the locks went on upstairs.
  const [dy, dr] = [y - DOOR.up * r, DOOR.r * r];
  p.oval(x, dy, dr * 1.32, dr * 1.12, { h: 0.9, a: 0.3, t: IRON });
  p.hoop(x, dy, dr * 1.24, dr * 1.04, 0.07, { h: 1, a: 0.52, t: BRASS });
  const mouth = new Path2D();
  mouth.ellipse(x, dy, dr * 1.1, dr * 0.88, 0, 0, 7);
  p.fill(mouth, { ...DARK, t: TERRACOTTA });
  if (lit > 0) {
    shine(p, mouth, x, dy + dr * 0.6, dr * 1.7, dr * 1.25, lit);
    p.wash("E", x, dy + dr * 0.8, dr * 2.6, dr * 1.8, 1, lit * 0.16);
  }
  p.within(mouth, () => {
    coals(p, x, dy + dr * 0.95, dr * 1.1, dr * 0.5, 16, lit * 0.7);
    for (let i = -3; i <= 3; i++) p.rect(x + i * dr * 0.31 - 0.055, dy - dr, 0.11, dr * 2, { h: 0.95, a: 0.13, e: 0, t: IRON });
  });
  // The leaf, laid back on its hinge.
  p.at(x - dr * 2.02, dy, () => {
    p.oval(0, 0, dr * 0.58, dr * 0.98, { h: 0.92, a: 0.28, e: 0, t: IRON });
    p.hoop(0, 0, dr * 0.42, dr * 0.76, 0.06, { h: 1, a: 0.46, t: BRASS });
    p.line([[dr * 0.5, -dr * 0.5], [dr * 0.86, -dr * 0.5]], 0.14, { h: 1, a: 0.38 });
    p.line([[dr * 0.5, dr * 0.5], [dr * 0.86, dr * 0.5]], 0.14, { h: 1, a: 0.38 });
  }, -0.06);
  dial(p, x, y - GAUGE.up * r, GAUGE.r * r);
  for (const s of [-1, 1]) {
    const [ex, ey, er] = [x + s * PANES.out * r, y - PANES.up * r, PANES.r * r];
    p.oval(ex, ey, er * 1.5, er * 1.5, { h: 0.95, a: 0.42, t: BRASS });
    p.oval(ex, ey, er, er, { h: 0.4, a: 0.12, e: lit * 0.55, t: GLASS });
    // It is tired, and has been for years.
    p.line([[ex - er * 1.5, ey - er * (1.35 + s * 0.35)], [ex + er * 1.5, ey - er * (1.35 - s * 0.35)]], er * 0.5, { h: 1, a: 0.24, t: IRON });
  }
}

/** A pressure gauge. The red has long since come off the end of the scale. */
function dial(p: Pad, x: number, y: number, r: number): void {
  p.wash("C", x + 0.1, y + 0.2, r * 1.6, r * 1.6, 0, 0.6);
  p.oval(x, y, r * 1.22, r * 1.22, { h: 0.95, a: 0.46, t: BRASS });
  p.oval(x, y, r, r, { h: 0.5, a: 0.46, e: 0.05, t: LINEN });
  p.wash("C", x, y + r * 0.7, r, r * 0.6, 0.1, 0.5);
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (0.8 + (i / 8) * 1.4);
    const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
    p.line([[x + c * 0.7, y + s * 0.7], [x + c * 0.9, y + s * 0.9]], r * (i > 5 ? 0.11 : 0.06), { h: 0.3, a: 0.1, t: i > 5 ? RUST : SOOT });
  }
}

/** A heap of it: `w` half its width, `h` how high. `hot` is for a fire. */
export function coals(p: Pad, x: number, y: number, w: number, h: number, n: number, hot = 0): void {
  p.poly([[x - w, y], [x - w * 0.5, y - h * 0.62], [x - w * 0.1, y - h * 0.96], [x + w * 0.4, y - h * 0.7], [x + w, y]], { h: 0.4, a: 0.07, e: hot * 0.6, t: SOOT });
  const r = Math.min(0.42, w * 0.2);
  for (let i = 0; i < n; i++) {
    // From the back to the front, and from the top down.
    const v = 1 - i / n;
    const [cx, cy] = [x + p.rng.range(-1, 1) * w * (1 - v * 0.86), y - v * h * 0.96];
    const [k, turn] = [r * p.rng.range(0.6, 1.15), p.rng.range(0, 3)];
    const lump: [number, number][] = [];
    for (let j = 0; j < 6; j++) lump.push([cx + Math.cos(j * 1.047 + turn) * k * p.rng.range(0.75, 1), cy + Math.sin(j * 1.047 + turn) * k * 0.85]);
    const warm = hot > 0 && p.rng.next() < 0.6;
    p.poly(lump, { h: 0.5 + p.rng.next() * 0.3, a: warm ? 0.3 : 0.1 + p.rng.next() * 0.06, e: warm ? hot : 0, t: warm ? TERRACOTTA : SLATE });
    // One face of each has the light on it.
    p.poly([lump[2] ?? [cx, cy], lump[3] ?? [cx, cy], lump[4] ?? [cx, cy], [cx, cy]], { h: 0.95, a: warm ? 0.46 : 0.3 }, 0.75);
  }
}

/** Laid down in better years. The first of each row has been tried. */
export function wine(p: Pad, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, { h: 0.2, a: 0.07, e: 0, t: SOOT });
  const step = 0.98;
  const [nx, ny] = [Math.floor(w / step), Math.floor(h / step)];
  for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) {
    const [cx, cy] = [x + (c + 0.5) * (w / nx), y + (r + 0.54) * (h / ny)];
    const v = p.rng.next();
    if (v < 0.2) continue;
    const t = v < 0.5 ? VERDIGRIS : v < 0.8 ? GLASS : SHELL;
    p.oval(cx, cy, 0.36, 0.36, { h: 0.7, a: 0.16, t });
    p.oval(cx - 0.02, cy - 0.02, 0.18, 0.18, { h: 0.95, a: 0.25, t });
    p.oval(cx, cy, 0.1, 0.1, { h: 1, a: v > 0.9 ? 0.06 : 0.4, t: v > 0.66 ? OAK : RUST });
    p.oval(cx - 0.17, cy - 0.2, 0.09, 0.055, { h: 1, a: 0.62 }, 0.8, -0.7);
  }
  const wood: Ink = { h: 0.86, a: 0.25, t: OAK };
  for (let c = 0; c <= nx; c++) p.rect(x + (c * w) / nx - 0.06, y - 0.1, 0.12, h + 0.2, wood);
  for (let r = 0; r <= ny; r++) {
    p.rect(x - 0.1, y + (r * h) / ny - 0.07, w + 0.2, 0.14, wood);
    p.rect(x - 0.1, y + (r * h) / ny - 0.07, w + 0.2, 0.04, { h: 1, a: 0.4 });
  }
}

/** Thread, let go of a long time ago, in a heap where it came to rest: `w` half its width. */
export function fallen(p: Pad, x: number, y: number, w: number, h: number): void {
  p.wash("C", x, y, w * 1.3, h * 0.6, 0, 0.6);
  p.oval(x, y - h * 0.2, w * 0.9, h * 0.42, { h: 0.6, a: 0.2, t: SILK }, 0.9);
  for (let i = 0; i < 26; i++) {
    const u = p.rng.range(-1, 1);
    const top = h * (1 - u * u);
    const [cx, cy, r] = [x + u * w * 0.8, y - p.rng.range(0.1, 0.8) * top, p.rng.range(0.16, 0.46) * w * 0.7];
    const q = new Path2D();
    q.ellipse(cx, cy, r, r * p.rng.range(0.3, 0.6), p.rng.range(-0.4, 0.4), p.rng.range(0, 3), p.rng.range(4, 7));
    p.stroke(q, 0.075, { h: 0.95, a: 0.34 + p.rng.next() * 0.24, t: SILK }, 0.85);
    p.at(0.03, 0.05, () => p.stroke(q, 0.03, { a: 0.1 }, 0.5, false));
  }
}

/** Where in the heap somebody has made themselves a hole: from its foot, and how big. The somebody is in `life/cellar.ts`. */
export const BURROW = { x: 0.9, y: 3.3, r: 1.15 } as const;

/** All of it that ever came down the middle of the shaft, up to the ceiling nearly. Nobody has had the heart. */
export function heap(p: Pad, x: number, y: number, w: number, h: number): void {
  const top = (u: number): number => h * Math.exp(-u * u * 2.6) * (1 - u ** 8);
  const pile = new Path2D();
  pile.moveTo(x - w, y);
  for (let i = -20; i <= 20; i++) pile.lineTo(x + (i / 20) * w, y - top(i / 20));
  pile.closePath();
  p.wash("C", x, y - h * 0.3, w * 1.25, h * 0.9, 0, 0.6);
  p.fill(pile, { h: 0.45, a: 0.13, e: 0, t: SILK });
  // From the back to the front: what fell last lies on top, and is the least gray.
  for (let i = 0; i < 230; i++) {
    const front = i / 230;
    const u = p.rng.range(-0.95, 0.95);
    const v = p.rng.range(0.04, 0.95) * (1 - front * 0.25);
    const [cx, cy, r] = [x + u * w, y - v * top(u), p.rng.range(0.35, 1.25)];
    const q = new Path2D();
    q.ellipse(cx, cy, r, r * p.rng.range(0.28, 0.62), p.rng.range(-0.5, 0.5) + u * 0.7, p.rng.range(0, 3), p.rng.range(3.5, 7));
    p.at(0.05, 0.08, () => p.stroke(q, 0.13, { a: 0.04 }, 0.6, false));
    p.stroke(q, p.rng.range(0.06, 0.12), { h: 0.6 + front * 0.4, a: 0.26 + front * 0.3 + p.rng.next() * 0.16, t: p.rng.next() < 0.12 ? SHELL : SILK }, 0.9);
  }
  const [bx, by, br] = [x + BURROW.x, y - BURROW.y, BURROW.r];
  p.oval(bx, by, br, br * 0.72, { ...DARK, t: SOOT });
  for (let i = 0; i < 9; i++) p.hoop(bx, by, br * p.rng.range(0.98, 1.2), br * p.rng.range(0.7, 0.9), 0.09, { h: 0.95, a: p.rng.range(0.28, 0.5), t: SILK });
}

/** For the doorway: the same fire, seen from a chair. */
export const warmth = (p: Pad, x: number, y: number, r: number): void => {
  p.wash("E", x, y, r, r * 0.8, 1, 0.3);
  p.stain(x, y, r, r * 0.8, COPPER, 0.5);
};
