/** The dumbwaiter and the lift, and the works they climb by, put together from their pieces. */
import { SLATS, slatStep } from "../../../../../assets/puppets/wreckage.js";
import { GEAR, PITCH, TEETH } from "../lift.ts";
import type { Stance } from "../lift.ts";
import { deckBarbs } from "../deck.ts";
import { WALL } from "../ironwork.ts";
import { thorn } from "./layBarriers.ts";
import type { Stock } from "./stock.ts";

/** Behind the barriers it is about to go through. */
const Z = -5;
/** How far down its roof the middle of the beam is that it is built round. */
const BEAM = 0.85;
/** From one slat to the next, as the light comes out between them. */
const SLAT = 1.16;
const PICTURED = (943 - 238) / SLATS / 72;

export function layLift(stock: Stock, stance: Stance): void {
  const { lean, real, y } = stance;
  layRacks(stock, stance);
  if (real) layGate(stock, stance);
  else layShutters(stock, stance);
  for (const d of [-1, 1]) stock.put("side", d * 9.24, y - BEAM, Z + 0.4, 0, { turned: d > 0 });
  stock.put("deck", 0, y - BEAM, Z + 0.6, lean / 9.3);
  deckBarbs(y, lean, real, (x, foot, a, len, hook, knife) => {
    if (knife) stock.put("knife", x, foot, Z + 0.5, a - Math.PI / 2, { sy: 0.93 });
    else thorn(stock, x, foot, Z + 0.5, a, len, hook);
  });
  layGears(stock, stance);
}

function layShutters(stock: Stock, { clock, low, rattle, y }: Stance): void {
  // Something dark behind them, for when they gape.
  stock.put("beam", 0, y - 6, Z - 0.4, 0, { sy: 10.5 });
  for (let i = 0; i < SLATS; i++) {
    const top = y - 1.28 - i * SLAT;
    if (top < low - 1) break;
    // They are loose in their runners, and it goes down them like a shiver.
    stock.put("slat", 0, top + Math.sin(clock * 23 - i * 0.9) * 0.035 * rattle, Z, Math.sin(clock * 17 + i * 2.1) * 0.0016 * rattle, { sy: (SLAT * 0.985) / PICTURED, v: -i * slatStep });
  }
}

const BARS = 14;
const WIDE = 18.8 / BARS;
const TALL = 2.6;
const DOWN = 8.75;

/** A gate that folds, a lamp still lit, and somebody's luggage. Whoever worked it is a puppet of his own. */
function layGate(stock: Stock, { swing, y }: Stance): void {
  const long = 538 / 72;
  // What they had packed. It slides about.
  stock.put("trunk", -5.6, y - 9.05, Z - 1, swing * 0.05);
  stock.put("case", -5.4 + swing * 0.3, y - 7.1, Z - 0.9, swing * 0.12);
  stock.put("trunk", 7.5 + swing * 0.2, y - 9.05, Z - 1, -swing * 0.06, { sx: 0.77, sy: 0.77 });
  stock.put("hatbox", -3.1, y - 9.05, Z - 0.8, 0, { sx: 0.66, sy: 0.66 });
  stock.put("mount", 0, y - 1.15, Z - 0.6);
  stock.put("lamp", 0, y - 1.5, Z - 0.5, swing);
  for (let i = 0; i <= BARS; i++) {
    const x = -9.4 + i * WIDE;
    stock.put("bar", x, y - 1 - (DOWN - 1) / 2, Z, 0, { sx: 0.95, sy: (DOWN - 1) / long });
    if (i === BARS) break;
    for (let k = 0; k < 3; k++) {
      const v = y - 1.2 - (k + 0.5) * TALL;
      for (const o of [-1, 1]) stock.put("bar", x + WIDE / 2, v, Z - 0.1, o * Math.atan2(WIDE, TALL), { sx: 0.6, sy: Math.hypot(WIDE, TALL) / long });
      stock.put("stud", x + WIDE / 2, v, Z + 0.1);
    }
  }
  stock.put("beam", 0, y - 9.4, Z + 0.2);
}

/** Teeth up both walls. They are the shaft's, so they go down past it. */
function layRacks(stock: Stock, { slip, y }: Stance): void {
  for (const d of [-1, 1]) {
    for (let i = 0; i < 13; i++) stock.put("rack", d * (WALL + 0.05), y - 4 + i * PITCH - slip, Z + 0.7, 0, { sx: 0.55, sy: PITCH / 0.54, turned: d > 0 });
  }
}

const REST = 0.427;
/** They go a tooth at a time: a push, and a rest on the pawl, that lets them rest and not go back. */
function layGears(stock: Stock, { nod, step, y }: Stance): void {
  for (const d of [-1, 1]) {
    const x = d * (WALL - GEAR - 0.22);
    const gy = y - 2.1;
    stock.put("gear", x, gy, Z + 0.8, -d * step * (6.2832 / TEETH));
    stock.put("pawl", x - d * 1.25, gy + 0.62, Z + 1.2, d * (Math.atan2(0.16 + nod, 0.53 + nod) - REST), { sx: 0.7, sy: 0.7, turned: d < 0 });
  }
}
