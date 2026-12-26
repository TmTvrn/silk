/** A letter of the hotel's sign, on the outside of the building: a cold one is something to hold, a buzzing one is a warning, and a lit one is a stove. */
import type { Sign } from "../../../../../assets/puppets/signs.js";
import { STROKES, WORD } from "../../../../../assets/puppets/signs.js";
import { clamp01, vary } from "../../../../shared/math.ts";
import { ARENA, GUESTS } from "../../../../sim/tuning.ts";
import type { Letter } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import { mix3 } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { PALE, RED } from "../../../palette.ts";
import type { GuestMind } from "../mind.ts";

const TIN: Rgb = [0.07, 0.075, 0.095];
const ENAMEL: Rgb = [0.11, 0.032, 0.04];
const GLASS: Rgb = [0.34, 0.2, 0.2];
/** The sign goes round the corner of the building, so what faces you is narrower than it is. */
export const TURNED = 0.84;
/** How far from the middle of the shaft each one's middle is: near enough that what you take hold of is where the wall was. */
const MIDDLE = ARENA.HALF_WIDTH + 0.4;
/** T and I are all in the middle, and have to lean in to be held. */
const THIN: ReadonlySet<Sign> = new Set(["T", "I"]);
export const middleOf = (g: Letter): number => g.side * (THIN.has(signOf(g.id)) ? MIDDLE - 0.85 : MIDDLE);
const [WIDE, TALL] = [2.9, 5.1];

const given = new Map<number, Sign>();
let latest = -1;
/** They come in the order they are read in, from the street up. */
export function signOf(id: number): Sign {
  const had = given.get(id);
  if (had) return had;
  // Another climb: the numbers have begun again.
  if (id < latest) given.clear();
  latest = id;
  const sign = WORD[given.size % WORD.length] as Sign;
  given.set(id, sign);
  return sign;
}

/** How brightly it burns, 0 to 1.3. Buzzing, it catches and loses it again, faster and faster. */
export function glowOf(g: Letter, m: GuestMind): number {
  if (g.light === "lit") return 1 + 0.35 * Math.exp(-m.since.acts * 9) + 0.04 * Math.sin(m.clock * 50);
  if (g.light === "dark") return 0;
  const t = clamp01(m.since.warns / GUESTS.LETTER.BUZZ);
  return vary(g.id, Math.floor(m.clock * 26)) < 0.35 + 0.4 * t ? 0.3 + 0.4 * t : 0.06;
}
/** Buzzing shakes it. */
export const shakeOf = (g: Letter, m: GuestMind): number => (g.light === "buzzes" ? 0.05 * Math.sin(m.clock * 90) : 0);

function eachStroke(g: Letter, m: GuestMind, draw: (ax: number, ay: number, bx: number, by: number, along: number) => void): void {
  const [cx, cy] = [middleOf(g) + shakeOf(g, m), g.y];
  let along = 0;
  for (const stroke of STROKES[signOf(g.id)]) for (let i = 0; i < stroke.length - 1; i++) {
    const [a, b] = [stroke[i] as readonly [number, number], stroke[i + 1] as readonly [number, number]];
    draw(cx + (a[0] - 0.5) * WIDE * TURNED, cy + (a[1] - 0.5) * TALL, cx + (b[0] - 0.5) * WIDE * TURNED, cy + (b[1] - 0.5) * TALL, along++);
  }
}

export function drawLetter(s: ShapeBatch, g: Letter, m: GuestMind): void {
  const cx = middleOf(g);
  for (const v of [-1.5, 1.5]) s.limb(cx - 1.4, g.y + v, cx + 2.4, g.y + v, 0.07, 0.07, TIN, 1, 0.4);
  eachStroke(g, m, (ax, ay, bx, by) => {
    s.limb(ax, ay, bx, by, 0.36, 0.36, TIN, 1.3, 0.5);
  });
  eachStroke(g, m, (ax, ay, bx, by) => {
    s.limb(ax, ay, bx, by, 0.24, 0.24, ENAMEL, 0.7, 0.5);
    s.line(ax, ay, bx, by, 0.06, 0.06, GLASS, 0.9);
  });
}

/** The gas in the tubes: a red thread while it is trying, and white in the middle of a blaze when it has caught. */
export function shineLetter(s: ShapeBatch, g: Letter, m: GuestMind): void {
  const k = glowOf(g, m);
  if (k <= 0) {
    // Just gone out, it is still cooling.
    const warm = Math.exp(-Math.max(0, m.since.acts - GUESTS.LETTER.LIT) * 5) * (m.since.acts < 3 ? 1 : 0);
    if (warm > 0.03) eachStroke(g, m, (ax, ay, bx, by) => { s.line(ax, ay, bx, by, 0.05, 0.05, RED, 0.6 * warm, 0.6); });
    return;
  }
  const lit = g.light === "lit";
  const core = mix3(RED, PALE, lit ? 0.62 : 0.15);
  if (lit) s.glow(middleOf(g), g.y, 6.4, RED, 0.34 * k);
  eachStroke(g, m, (ax, ay, bx, by, i) => {
    // While it only buzzes, not all of it has caught.
    const here = lit || vary(g.id + i, Math.floor(m.clock * 19)) > 0.3 ? k : k * 0.15;
    s.glowLine(ax, ay, bx, by, 0.9, 0.9, RED, 0.42 * here);
    s.line(ax, ay, bx, by, 0.1, 0.1, RED, 0.9 * here, 0.6);
    s.line(ax, ay, bx, by, 0.05, 0.05, core, Math.min(1, here), 0.8);
  });
  if (lit) return;
  // A spark, from wherever it is worst.
  const n = Math.floor(m.clock * 14);
  const [x, y] = [middleOf(g) + (vary(g.id, n) - 0.5) * 2, g.y + (vary(g.id, n + 7) - 0.5) * TALL];
  for (let i = 0; i < 4; i++) {
    const a = vary(n, i) * 6.3;
    s.line(x, y, x + Math.cos(a) * 0.5, y + Math.sin(a) * 0.5, 0.03, 0.01, PALE, 0.9, 0.8);
  }
}
