/**
 * You put her away as she did the others: from the feet up, round and round, and
 * then hung where you can see her. It never quite hides who it was.
 */
import { clamp01, ease, lerp } from "../../shared/math.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE } from "../palette.ts";

/** When you begin on her, when you have finished, and when she is where she will stay. */
const WRAP = [6.2, 9.4, 11.6] as const;
/** She is all silk by now: there is nothing of her left to draw. */
export const shrouded = (t: number): boolean => t > WRAP[1];

const SILK: Rgb = [1.1, 1.02, 0.92];
/** The shape of her, in a few pieces, each before the one it comes up from behind: from how far up, how wide, to where, how wide. */
const HER = [[1.3, 1.16, 3.3, 0.3], [-0.9, 1.46, 0.45, 1.5], [-5.7, 0.4, -4.5, 1.3], [-3.95, 1.86, -2.75, 2.12]] as const;
/** What is left of eight legs, on either side. */
const STUMPS = [-0.85, -0.3, 0.25, 0.75] as const;
const FOOT = -6;
const TOP = 3.6;

/** How far it has got: `k` of her is wound, `turn` round, and it hangs at (x, y), this large and swinging this much. */
export interface Wound {
  k: number;
  aside: number;
  swing: number;
  size: number;
  x: number;
  y: number;
}
export function woundAt(t: number, clock: number, wx: number, wy: number, calm: number): Wound {
  const aside = ease((t - WRAP[1]) / (WRAP[2] - WRAP[1]));
  const late = Math.max(0, t - WRAP[2]);
  return {
    k: clamp01((t - WRAP[0]) / (WRAP[1] - WRAP[0])),
    swing: calm * aside * (Math.sin((t - WRAP[1]) * 1.5) * 0.09 * Math.exp(-late * 0.35) + Math.sin(clock * 0.5) * 0.008),
    size: 1 - 0.42 * aside,
    x: lerp(wx, -5.6, aside),
    y: lerp(wy, 4.9, aside),
    aside
  };
}
/** The modelled one: how far down and up it goes, and how wide it is at some height. */
export interface Girth {
  foot: number;
  top: number;
  at: (v: number) => number;
  /** How much higher the edge of it is, this far to the right. */
  slant: (u: number) => number;
}

/** (wx, wy) is where she was when you began, `roof` what she hangs from after, (handX, handY) where the thread comes from. */
export function drawShroud(s: ShapeBatch, t: number, clock: number, wx: number, wy: number, roof: number, handX: number, handY: number, calm: number, modelled: Girth | null): void {
  const { aside, k, size, swing, x, y } = woundAt(t, clock, wx, wy, calm);
  if (k <= 0) return;
  const high = modelled?.top ?? TOP;
  const breath = 1 + Math.sin(clock * 1.1) * 0.012;
  // Hung from the top of it, and swinging about that.
  const at = (u: number, v: number): [number, number] => [x + (u + (v - high) * swing) * size, y + v * size];
  if (aside > 0) {
    const [tx, ty] = at(0, high);
    // Thrown up to the roof first; then she swings under it.
    const thrown = Math.min(1, (t - WRAP[1]) * 5);
    s.line(tx, ty, lerp(tx, -5.6, 0.7 * thrown), lerp(ty, roof, thrown), 0.05, 0.05, BONE, 0.9, 0.08);
    s.shade(x + 0.3, y - 1.4 * size, 3.4 * size, 0.3);
  }
  if (modelled) {
    const level = lerp(modelled.foot, high, k);
    if (k < 1) drawLaying(s, at, t, level, modelled.at(level) + 0.12, handX, handY, modelled.slant);
    return;
  }
  const level = lerp(FOOT, TOP, k);
  const turn = Math.min(t, WRAP[1]) * 1.6;
  STUMPS.forEach((v, i) => {
    const there = clamp01(level - v);
    if (there > 0) for (const o of [-1, 1]) {
      const [ax, ay] = at(o * 0.9, v);
      const [bx, by] = at(o * (1.3 + 0.42 * there), v + 0.12 * (1.5 - i));
      s.wound(ax, ay, bx, by, 0.42 * size, 0.3 * size, SILK, 0.6, turn + i, 0.05, 5 / size);
    }
  });
  for (const [v0, r0, v1, r1] of HER) {
    // Not until the thread has got that far.
    const u = clamp01((level - v0 + r0) / (v1 + r1 - v0 + r0));
    if (u <= 0) continue;
    // It grows up from its foot.
    const full = Math.min(1, u * 3);
    const foot = v0 - r0 * (1 - full);
    const [ax, ay] = at(0, foot);
    const [bx, by] = at(0, lerp(foot, v1, u));
    const there = full * size * breath;
    s.wound(ax, ay, bx, by, r0 * there, lerp(r0, r1, u) * there, SILK, 0.6, turn, 0.055, 5 / size);
  }
  if (k < 1) drawLaying(s, at, t, level, level < -1.4 ? 2.1 : level < 1 ? 1.7 : 1.2, handX, handY);
}

/** The thread itself, from you to where you have got to. */
function drawLaying(s: ShapeBatch, at: (u: number, v: number) => [number, number], t: number, level: number, wide: number, handX: number, handY: number, slant: (u: number) => number = () => 0): void {
  const a = t * 7;
  const [u, v] = [Math.sin(a) * wide, -Math.sin(a) * wide * 0.4];
  const [x, y] = at(u, level + 0.1 + slant(u));
  const [bx, by] = at(v, level - 0.1 + slant(v));
  s.line(handX, handY, x, y, 0.035, 0.045, BONE, 0.9, 0.06);
  if (Math.cos(a) > 0) s.line(x, y, bx, by, 0.055, 0.055, BONE, 0.9, 0.06);
}
