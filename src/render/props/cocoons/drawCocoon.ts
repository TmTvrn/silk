import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, GOLD } from "../../palette.ts";
import { Frame } from "../frame.ts";
import { drawFace } from "./drawFace.ts";
import type { Keepsake } from "./guests.ts";
import { KEEPSAKES, OVER } from "./keepsakes.ts";
import type { Sleeper } from "./sleeper.ts";

const SILK: Rgb = [0.72, 0.63, 0.51];
const DULL: Rgb = [0.36, 0.335, 0.31];
const SKIN: Rgb = [0.84, 0.74, 0.61];
const DARK: Rgb = [0.045, 0.036, 0.034];
/** Where the window is, up the body. */
const WINDOW = 0.3;
/** What would be in the way of a hand on the right. */
const CLUTTERED: readonly Keepsake[] = ["key", "tassel", "twin", "leaf"];

const at = new Frame();

/** It turns about the knot it hangs from, but no further than the game would have it. */
const stand = (m: Sleeper, x: number, y: number): Frame => at.set(x + Math.sin(m.swing.at) * 0.35, y, m.swing.at, 1);

/** One of the other twenty-four, put away. A small face, and something warm still going on inside. */
export function drawCocoon(s: ShapeBatch, m: Sleeper, x: number, y: number, top: number): void {
  stand(m, x, y);
  s.line(at.X(0, 0.92), at.Y(0, 0.92), x, top, 0.032, 0.02, BONE, 0.75, 0.05, 0.6);
  if (m.open) drawEmpty(s, m);
  else drawFull(s, m);
}

/** Something warm is still going on inside, and more so as you come. */
const warmth = (m: Sleeper): number => 0.11 + 0.03 * Math.sin(m.clock * (1.5 + 0.9 * m.wake) + m.id) + 0.2 * m.hope * (1 - m.forlorn);

/** What there is to draw behind one that is modelled: its warmth on the wall, and the thread on up from the end of its cord. */
export function drawBehind(s: ShapeBatch, m: Sleeper, x: number, y: number, top: number, end: { x: number; y: number }): void {
  stand(m, x, y);
  if (!m.open) s.glow(at.x, at.y, 2.3, GOLD, warmth(m));
  s.line(end.x, end.y - 0.12 - s.offsetY, x, top, 0.034, 0.02, BONE, 0.8, 0.05, 0.6);
}
/** And over it: breath, water and light. */
export function drawOver(s: ShapeBatch, m: Sleeper, x: number, y: number): void {
  if (m.open) return;
  stand(m, x, y);
  s.glow(at.X(0, WINDOW), at.Y(0, WINDOW), 0.7, GOLD, 0.07 * m.hope * (1 - m.forlorn));
  OVER[m.guest.keep]?.(s, at, m);
}

function drawFull(s: ShapeBatch, m: Sleeper): void {
  const { guest: g, wake, hope } = m;
  const breath = Math.sin(m.clock * (1.5 + 0.9 * wake) + m.id);
  const r = 0.6 * g.fat * (1 + breath * 0.026);
  const end = -1.06 * g.long;
  const b = m.bow.at;
  s.shade(at.x, at.y - 0.1, 1.55, 0.45);
  s.glow(at.x, at.y, 2.3, GOLD, warmth(m));
  const warm = 0.06 + 0.02 * breath + 0.12 * wake + 0.1 * hope;
  const silk = mix3(SILK, GOLD, 0.05 + 0.14 * hope);
  const turn = m.id * 0.7;
  // The knot, the shoulders, the middle and the tail, bent as it bends.
  s.wound(at.X(0, 0.94), at.Y(0, 0.94), at.X(0, 0.56), at.Y(0, 0.56), 0.1, r * 0.72, silk, 0.6, turn, warm * 0.7, 9);
  s.wound(at.X(b, -0.28), at.Y(b, -0.28), at.X(-b * 0.6, end * 0.92), at.Y(-b * 0.6, end * 0.92), r * 0.94, 0.13, silk, 0.6, turn + 1.7, warm, 9);
  s.wound(at.X(0, 0.4), at.Y(0, 0.4), at.X(b, -0.3), at.Y(b, -0.3), r, r * 0.95, silk, 0.6, turn, warm, 9);
  // An elbow, or whatever they have.
  const p = m.push.at;
  if (Math.abs(p) > 0.06) {
    const u = Math.sign(p) * (r * 0.62 + Math.abs(p) * 0.2) + b * 0.7;
    s.wound(at.X(u * 0.8, m.pushAt - 0.05), at.Y(u * 0.8, m.pushAt - 0.05), at.X(u, m.pushAt), at.Y(u, m.pushAt), 0.24, 0.17, silk, 0.7, turn + 0.4, warm + 0.08, 9);
  }
  if (m.hand.at > 0.05) drawHand(s, m, r, silk, warm);
  KEEPSAKES[g.keep]?.(s, at, m);
  drawFace(s, at, WINDOW, m);
}

/** On whichever side has nothing hanging off it. */
function drawHand(s: ShapeBatch, m: Sleeper, r: number, silk: Rgb, warm: number): void {
  const o = CLUTTERED.includes(m.guest.keep) ? -1 : 1;
  const out = m.hand.at;
  const u = o * r * 0.86;
  const v = -0.14;
  // The sleeve it has made of the silk, the arm, and four fingers and a thumb if you were near enough to count.
  const a = 0.75 + m.wave;
  const wu = u + o * Math.cos(a) * 0.34 * out;
  const wv = v + Math.sin(a) * 0.34 * out;
  const hu = wu + o * Math.cos(a + m.wave * 0.8) * 0.2 * out;
  const hv = wv + Math.sin(a + m.wave * 0.8) * 0.2 * out;
  at.limb(s, u, v, wu, wv, 0.085, 0.07, SKIN, 0.7, 0.1, 0.1);
  for (let i = -1; i <= 1; i++) {
    const f = a + m.wave * 0.8 + i * 0.5;
    at.limb(s, hu, hv, hu + o * Math.cos(f) * 0.13 * out, hv + Math.sin(f) * 0.13 * out, 0.05, 0.034, SKIN, 0.7, 0.1, 0.12);
  }
  at.ball(s, hu, hv, 0.095, SKIN, 0.7, 0.1, 0.12);
  s.wound(at.X(u - o * 0.16, v - 0.05), at.Y(u - o * 0.16, v - 0.05), at.X(u + o * 0.1 * out, v + 0.07 * out), at.Y(u + o * 0.1 * out, v + 0.07 * out), 0.2, 0.12, silk, 0.7, 1, warm, 9);
}

/** Someone who got out on another climb. She has not taken it down. */
function drawEmpty(s: ShapeBatch, m: Sleeper): void {
  const flap = m.swing.speed * 0.12;
  const stir = Math.sin(m.clock * 1.3 + m.id) * 0.03;
  s.shade(at.x, at.y, 1.1, 0.35);
  s.wound(at.X(0, 0.9), at.Y(0, 0.9), at.X(0, 0.5), at.Y(0, 0.5), 0.09, 0.34, DULL, 0.6, m.id, 0, 9);
  at.limb(s, 0, 0.36, 0, -0.5, 0.3, 0.1, DARK, 0.1, 0);
  for (let i = 0; i < 2; i++) {
    const o = i ? 1 : -1;
    const u = o * (0.42 + stir * o + flap);
    s.wound(at.X(o * 0.2, 0.46), at.Y(o * 0.2, 0.46), at.X(u, -0.28), at.Y(u, -0.28), 0.2, 0.16, DULL, 0.6, m.id + i, 0, 9);
    s.wound(at.X(u, -0.28), at.Y(u, -0.28), at.X(u * 0.6 + flap, -0.86), at.Y(u * 0.6 + flap, -0.86), 0.16, 0.045, DULL, 0.6, m.id + i, 0, 9);
    at.line(s, u * 0.6, -0.8, u * 1.1 + flap * 2, -1.4, 0.022, 0.012, BONE, 0.55);
    at.line(s, u, -0.3, u * 1.5 + flap, -0.62, 0.018, 0.01, BONE, 0.45);
  }
}
