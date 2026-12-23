/** Who is in the next room. They keep still when you are level with them, or they do whatever it is that they do. */
import { ease, smooth, vary } from "../../../shared/math.ts";
import { habit } from "../life/life.ts";
import type { Beyond } from "./room.ts";
import { EYES, SHADOW } from "./room.ts";

/** Lamplight, until you are nearly level with it. Then somebody would rather you had not seen. */
export function lamplight({ s, t, x, foot, above, mood }: Beyond, u: number, v: number): void {
  const k = ease((above + 5.5) / 1.6);
  if (k <= 0) return;
  const lit = k * (k < 1 ? 0.75 + 0.25 * Math.sin(t * 9) : 1) * mood.lamps;
  s.limb(x(u - 0.3), foot + v + 0.1, x(u + 0.3), foot + v + 0.1, 0.42, 0.42, [mood.warm[0] * 0.5, mood.warm[1] * 0.5, mood.warm[2] * 0.5], 0, 0, 0.7, lit * 0.7);
  s.glow(x(u), foot + v, 5.4, mood.warm, 0.2 * lit);
  s.glow(x(u), foot + v - 0.2, 1.8, mood.warm, 0.26 * lit);
}

/** A blink every few seconds, and none of them at once. */
export function eyes({ s, t, id, x, foot }: Beyond, u: number, v: number, gap: number, r: number, n: number, open = 1): void {
  const shut = habit(t, 3.7 + vary(id, n) * 3, 0.22, vary(id, n + 9)) >= 0 ? 0.1 : 1;
  const k = open * shut;
  if (k < 0.05) return;
  for (const o of [-1, 1]) s.line(x(u + o * gap), foot + v - r * 0.5 * k, x(u + o * gap), foot + v + r * 0.5 * k, r, r, EYES, 0.8 * open);
}

/** Somebody tall goes along past the windows. Halfway, he stops, and looks this way. */
export function passer(b: Beyond, from: number, to: number, every: number): void {
  const { s, t, calm, id, x, foot } = b;
  const u = habit(t, every, 15, vary(id, 3));
  if (u < 0) return;
  const gone = u < 0.42 ? smooth(u / 0.42) * 0.5 : u < 0.66 ? 0.5 : 0.5 + smooth((u - 0.66) / 0.34) * 0.5;
  const looks = ease(Math.min((u - 0.44) * 16, (0.64 - u) * 16));
  const at = from + (to - from) * gone;
  const step = gone * Math.abs(to - from) * 1.9;
  const bob = Math.abs(Math.sin(step)) * 0.12 * calm;
  const y = foot + 1.2 + bob;
  const way = to > from ? 1 : -1;
  const lean = u < 0.42 || u > 0.66 ? way * 0.16 : 0;
  s.limb(x(at), y + 1.2, x(at + lean), y + 3.6, 0.95, 0.52, SHADOW, 0.35, 0.05);
  s.limb(x(at + lean), y + 3.7, x(at + lean), y + 3.9, 0.56, 0.5, SHADOW, 0.35, 0.05);
  // Six feet, in the order he was taught.
  for (let i = 0; i < 4; i++) {
    const a = Math.sin(step + i * 1.57) * 0.34 * (lean ? 1 : 0.1);
    s.limb(x(at - 0.45 + i * 0.3), y + 0.8, x(at - 0.45 + i * 0.3 + a), foot + 1.1, 0.12, 0.07, SHADOW, 0.3, 0.05);
  }
  // He has kept his hat on.
  const [hx, hy] = [at + lean, y + 4.75];
  s.ball(x(hx), hy, 0.44, SHADOW, 0.35, 0.1);
  s.limb(x(hx - 0.62), hy + 0.34, x(hx + 0.62), hy + 0.34, 0.07, 0.07, SHADOW, 0.35, 0.05);
  s.limb(x(hx - 0.02), hy + 0.5, x(hx + 0.04), hy + 0.86, 0.36, 0.33, SHADOW, 0.35, 0.05);
  for (const o of [-1, 1]) {
    const w = Math.sin(t * 1.3 + o) * 0.1 * calm;
    s.line(x(hx + o * 0.3), hy + 0.2, x(hx + o * 0.8 + w), hy + 1.1 + w, 0.035, 0.025, SHADOW, 0.9);
  }
  if (looks > 0.05) eyes({ ...b, foot: hy }, hx, -0.02, 0.15, 0.055, 1, looks);
}

/** Small ones along the picture rail, nose to tail. When the first stops, the rest find out one at a time. */
export function railing(b: Beyond, v: number, n: number, wide: number): void {
  const { s, t, calm, id, x, foot } = b;
  const way = vary(id, 5) < 0.5 ? 1 : -1;
  const y = foot + v;
  for (let i = 0; i < n; i++) {
    const own = t * 0.5 + vary(id, 1) * 40 - i * 0.24;
    // Three steps of going, and one of thinking about it.
    const go = Math.floor(own / 4) * 3 + 3 * smooth(Math.min(1, (own % 4) / 3));
    const u = go * 0.8 - i * 0.62;
    const at = ((u % wide) + wide) % wide;
    const k = ease(Math.min(at, wide - at));
    if (k < 0.05) continue;
    const px = way > 0 ? at : wide - at;
    const r = 0.17 * k * (i ? 1 : 1.25);
    const legs = own % 4 < 3 ? go * 9 : 0;
    for (let l = -1; l <= 1; l++) {
      const a = Math.sin(legs + l * 2 + i) * 0.09 * calm;
      s.line(x(px + l * 0.13), y + r, x(px + l * 0.24 + a), y, 0.024, 0.016, SHADOW, 1);
    }
    s.ball(x(px - way * r * 0.5), y + r * 1.25, r, SHADOW, 0.9, 0.4);
    s.ball(x(px + way * r * 0.8), y + r * 1.05, r * 0.6, SHADOW, 0.9, 0.4);
  }
}
