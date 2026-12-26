/**
 * What they do to each other. The game says that it happened and who did it;
 * this is what makes it plain from the other end of the shaft, and at whose
 * expense. Each has one moment, and is not subtle about it.
 */
import { approach, clamp01, vary } from "../../../shared/math.ts";
import type { Guest, Maitre } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, GOLD, PALE } from "../../palette.ts";
import type { Senses } from "../senses.ts";
import { wasCutAt } from "./draw/cutting.ts";
import type { GuestMind } from "./mind.ts";

/** How far off he can hear ninety candles being lit, as the game has it; and how near the Colonel has to be before he sees who it is. */
const HEARS = 30;
const KNOWS = 9;

/** Monsieur Mantel has two weaknesses: the third beat, and rank. */
export function mindOthers(m: GuestMind, g: Maitre, guests: readonly Guest[], now: Senses): void {
  const calm = g.mood === "still";
  const up = calm && guests.some((n) => n.kind === "chandelier" && n.beat === 2 && Math.abs(n.y - g.y) < HEARS);
  const colonel = calm && !up && guests.some((n) => n.kind === "snail" && Math.abs(n.y - g.y) < KNOWS && Math.hypot(n.x - now.youX, n.y - now.youY) < 3.4);
  m.awe = approach(m.awe, up ? 1 : 0, now.dt * (up ? 9 : 5));
  m.bow = approach(m.bow, colonel ? 1 : 0, now.dt * (colonel ? 5 : 2.2));
}

/** Those who do not simply fall. Returns false for anybody who does. */
export function carriedOff({ by, last, left }: GuestMind, dt: number): boolean {
  // He has forty feet, and until now he had never needed to use them all at once.
  if (last.kind === "longGuest" && by === "shears") {
    last.clock += 4 * dt;
    return true;
  }
  // Off his shelf backwards, still bowing, and out in front of whoever has his table now.
  if (last.kind === "maitre") {
    last.x -= last.side * 9 * dt;
    last.y += (15 - 44 * left) * dt;
    return true;
  }
  if (last.kind !== "silverfish" && last.kind !== "grabber") return false;
  // Steam lifts it clean off the thread, and drops it when it has finished; a draught only takes it along.
  if (by === "kettle") {
    last.x += (last.x > 0 ? -1 : 1) * 6.5 * dt;
    last.y += (19 - 38 * left) * dt;
  } else if (by === "draught") {
    last.x += (last.x > 0 ? -1 : 1) * 17 * dt;
    last.y += (3 - 14 * left) * dt;
  } else return false;
  return true;
}

export function shineMeeting(s: ShapeBatch, g: Guest, m: GuestMind): void {
  if (m.left > 0 && m.by === "kettle") boiledOff(s, g, m);
  if (m.left > 0 && m.by === "shears") snipped(s, g, m);
  if (m.left > 0 && m.by === "letter") singed(s, g, m);
  if (g.kind === "maitre" && m.awe > 0.02) dazzled(s, g, m);
}

/** A cloud with a silverfish in it. */
function boiledOff(s: ShapeBatch, g: Guest, m: GuestMind): void {
  const { left } = m;
  const k = 1 - clamp01(left / 1.25);
  if (left < 0.24) s.ring(g.x, g.y, 0.8 + left * 15, 0.16 * (1 - left / 0.24), PALE, 0.9);
  for (let i = 0; i < 9; i++) {
    const a = vary(g.id, i) * Math.PI * 2;
    const out = 0.35 + left * (1.1 + vary(i, 3));
    s.shade(g.x + Math.cos(a) * out, g.y + Math.sin(a) * out * 0.8 + left * 1.4, 0.5 + 0.7 * left, 0.6 * k, PALE);
  }
  // It drips.
  for (let i = 0; i < 6; i++) {
    const u = (left * 2.2 + i / 6) % 1;
    s.line(g.x + (vary(i, 5) - 0.5) * 1.5, g.y - 0.5 - u * 2.4, g.x + (vary(i, 5) - 0.5) * 1.5, g.y - 0.8 - u * 2.7, 0.05, 0.02, PALE, 0.8 * k * (1 - u));
  }
}

/** Both blades, for once at the full size of what she feels about it; and everything that was hemmed. */
function snipped(s: ShapeBatch, g: Guest, m: GuestMind): void {
  const { left } = m;
  const x = g.kind === "silverfish" ? g.x : wasCutAt(m);
  if (left < 0.34) {
    const shut = clamp01(left / 0.09);
    const k = 1 - clamp01((left - 0.1) / 0.24);
    for (const o of [-1, 1]) {
      const a = o * 0.85 * (1 - shut) + Math.PI / 2;
      s.line(x - Math.cos(a) * 1.6, g.y - Math.sin(a) * 1.6, x + Math.cos(a) * 4.4, g.y + Math.sin(a) * 4.4, 0.2 * k, 0.03, PALE, k, 1);
    }
    s.glow(x, g.y, 3.4, PALE, 0.55 * k);
  }
  for (let i = 0; i < 14; i++) {
    const a = vary(g.id, i) - 0.5;
    const t = left * (0.8 + 0.5 * vary(i, 9));
    if (t > 1.2) continue;
    s.scrap(i % 3, x + a * 11 * t + a, g.y + (vary(i, 4) * 7 - 7 * t) * t, 0.2, t * 9 + i, i + t * 7, BONE, i, 1 - t / 1.2);
  }
}

/** It was not a bed. */
function singed(s: ShapeBatch, g: Guest, { left }: GuestMind): void {
  const k = 1 - clamp01(left / 0.35);
  s.glow(g.x, g.y, 3.2, GOLD, 0.9 * k);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    s.line(g.x + c * (0.9 + left * 5), g.y + n * (0.9 + left * 5), g.x + c * (1.5 + left * 7), g.y + n * (1.5 + left * 7), 0.07 * k, 0.02, GOLD, k, 0.9);
  }
  // He goes down smoking.
  for (let i = 0; i < 7; i++) s.shade(g.x + (vary(i, 2) - 0.5) * 0.8, g.y + 0.6 + i * 0.7 * Math.min(1, left * 2), 0.35 + i * 0.09, 0.4 * (1 - clamp01(left / 1.3)), [0.12, 0.11, 0.12]);
}

/** Ninety candles, and all of them in his eyes. While they are, nobody is on the door. */
function dazzled(s: ShapeBatch, g: Maitre, m: GuestMind): void {
  const o = -g.side;
  const y = g.y + 1.95;
  for (const u of [-0.24, 0.24]) s.glow(g.x + o * 0.05 + u, y, 0.7, GOLD, 0.8 * m.awe);
  // What comes down on an upturned face.
  for (const u of [-0.8, 0, 0.8]) s.line(g.x + u * 0.5, y + 0.5, g.x + u * 1.7, y + 3, 0.03, 0.16, GOLD, 0.2 * m.awe, 0.7);
}
