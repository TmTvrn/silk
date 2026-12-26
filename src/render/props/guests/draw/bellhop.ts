import { clamp01, vary } from "../../../../shared/math.ts";
import { GUESTS } from "../../../../sim/tuning.ts";
import type { Bellhop } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import { mix3 } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { GOLD, INK, PALE, RED } from "../../../palette.ts";
import { Frame } from "../../frame.ts";
import type { GuestMind } from "../mind.ts";

const BRASS: Rgb = [0.62, 0.4, 0.13];
const CLOTH: Rgb = [0.36, 0.035, 0.06];
const GLOVE: Rgb = [0.8, 0.74, 0.64];
const { BLAST, FUSE } = GUESTS.BELLHOP;
const at = new Frame();

/** A counter bell with legs. He waits on a bell-pull, runs on air, and rings with his whole body. */
export function drawBellhop(s: ShapeBatch, g: Bellhop, m: GuestMind): void {
  if (m.left > 0) return;
  const { clock: t, since } = m;
  const rings = g.mood === "rings" || g.mood === "left";
  const comes = g.mood === "comes";
  const thrown = g.mood === "thrown";
  const fuse = rings ? clamp01(g.clock / FUSE) : 0;
  const hop = rings ? Math.sin(clamp01(since.warns / 0.3) * Math.PI) : 0;
  const hot = rings ? clamp01(fuse * 0.5 + Math.exp(-since.warns * 7)) : 0;
  const dir = m.vx < 0 ? -1 : 1;
  at.set(g.x, g.y + hop * 0.42, thrown ? -g.clock * 15 : comes ? -0.3 * dir : Math.sin(t * 1.3) * 0.07, 1 - 0.14 * hop, 1 + 0.16 * hop);
  if (g.mood === "waits") s.line(at.X(0.8, 0.75), at.Y(0.8, 0.75), g.x + 0.8, g.y + 48, 0.035, 0.035, CLOTH, 1);

  for (const side of [-1, 1]) {
    // Legs that go round like wheels, and arms that go up at every ding.
    const p = m.gait * 2.4 + (side > 0 ? Math.PI : 0);
    const swing = comes ? Math.sin(p) * 0.45 : thrown ? Math.sin(t * 27 + side) * 0.4 : 0.05 * side;
    const lift = comes ? Math.max(0, Math.cos(p)) * 0.3 : hop * 0.2;
    at.limb(s, side * 0.2, -0.55, side * 0.22 + swing * 0.5, -0.8 + lift * 0.5, 0.11, 0.09, INK, 1.2);
    at.limb(s, side * 0.22 + swing * 0.5, -0.8 + lift * 0.5, side * 0.24 + swing, -1.03 + lift, 0.1, 0.09, GLOVE);
    at.limb(s, side * 0.24 + swing, -1.07 + lift, side * 0.32 + swing + (comes ? 0.16 * dir : side * 0.08), -1.07 + lift, 0.11, 0.09, INK, 1.4, 0.6);
    const up = thrown ? Math.sin(t * 23 + side) * 0.6 : g.mood === "waits" && side > 0 ? 0.95 : comes ? Math.sin(p) * 0.4 : hop * 0.8 - 0.25;
    at.limb(s, side * 0.46, -0.22, side * 0.85, -0.2 + up * 0.5, 0.11, 0.1, CLOTH);
    at.limb(s, side * 0.85, -0.2 + up * 0.5, side * (0.95 - 0.1 * up), -0.1 + up * 0.95, 0.1, 0.1, CLOTH);
    at.ball(s, side * (0.95 - 0.1 * up), up, 0.17, GLOVE);
  }
  at.limb(s, 0, -0.5, 0, -0.2, 0.42, 0.44, CLOTH, 1);
  for (let i = 0; i < 6; i++) at.ball(s, i % 2 ? 0.16 : -0.16, -0.48 + (i >> 1) * 0.14, 0.045, BRASS, 1, 1, 0.3);

  // The bell, and the hammer that is on it at every ding.
  const brass = mix3(BRASS, RED, hot * 0.8);
  const back = rings ? 0.35 * clamp01(since.warns * 3) : 0.2;
  at.limb(s, 0.8, 0.05, 1.05 + back, 0.4, 0.05, 0.05, BRASS);
  at.limb(s, 1.05 + back, 0.4, 0.86 + back, 0.72, 0.05, 0.12, BRASS, 1, 1);
  at.limb(s, -0.88, 0.02, 0.88, 0.02, 0.09, 0.09, brass, 1.2, 1, hot * 0.4);
  at.limb(s, -0.22, 0.3, 0.22, 0.3, 0.6, 0.6, brass, 1.2, 1, hot * 0.5);
  at.limb(s, -0.24, 0.98, 0.2, 1.04, 0.19, 0.19, CLOTH, 1.2);
  at.line(s, -0.42, 0.87, 0.34, 0.95, 0.045, 0.045, BRASS, 1);

  const shut = !thrown && t % 3.7 < 0.14;
  for (const side of [-1, 1]) {
    at.ball(s, side * 0.28, 0.46, shut ? 0.05 : 0.21 + 0.04 * fuse, PALE, 0.4, 0.4, 0.35);
    if (!shut) at.ball(s, side * 0.28 + (comes ? 0.07 * dir : 0), 0.45, 0.11, INK, 0, 1);
  }
  // The same smile, and as wide as it goes as soon as there is anything to do.
  const grin = comes || thrown || rings ? 0.075 + 0.04 * hop : 0.03;
  for (const side of [-1, 1]) at.line(s, 0, 0.13 - grin, side * 0.21, 0.17, grin, 0.025, INK, 1);
}

/** The heat in him, a ring of sound at every ding, and at the last as much sound as he has in him. */
export function shineBellhop(s: ShapeBatch, g: Bellhop, m: GuestMind): void {
  const { since } = m;
  if (m.left > 0) {
    if (m.left > 0.75) return;
    const k = m.left / 0.75;
    s.glow(g.x, g.y, BLAST * (0.7 + 0.6 * k), GOLD, 1.3 * (1 - k) ** 3);
    s.glow(g.x, g.y, 2.4, PALE, 1.8 * Math.max(0, 1 - k * 4));
    // The first of them is as far as it can hurt anybody.
    for (let i = 0; i < 4; i++) {
      const u = clamp01((m.left - i * 0.07) / 0.45);
      if (u > 0 && u < 1) s.ring(g.x, g.y, BLAST * (1 - (1 - u) ** 3) * (1 - i * 0.13), (0.3 - i * 0.05) * (1 - 0.6 * u), i ? GOLD : mix3(GOLD, PALE, 0.5), (1 - u) * 1.3);
    }
    // Nuts, springs and buttons.
    for (let i = 0; i < 14; i++) {
      const a = (i + vary(m.id, i)) * 0.449;
      const far = (2 + 4 * vary(m.id, i + 20)) * (1 - (1 - k) ** 2);
      const y = g.y + Math.sin(a) * far - 5 * k * k;
      s.ball(g.x + Math.cos(a) * far, y, 0.09 * (1 - k), BRASS, 1, 1, 1);
    }
    return;
  }
  if (g.mood === "thrown") {
    for (let i = 0; i < 5; i++) s.glow(g.x - Math.sin(m.clock * 9 + i) * 0.3, g.y - i * 0.7, 0.8 - i * 0.12, GOLD, 0.4 - i * 0.07);
    return;
  }
  if (g.mood !== "rings" && g.mood !== "left") {
    if (g.mood === "comes") for (const d of [0, 0.12]) if (since.stirs > d && since.stirs < d + 0.4) s.ring(g.x, g.y + 0.4, 1 + (since.stirs - d) * 5, 0.05, GOLD, 0.7 * (1 - (since.stirs - d) / 0.4));
    return;
  }
  const fuse = clamp01(g.clock / FUSE);
  const ding = Math.exp(-since.warns * 6);
  s.glow(g.x, g.y + 0.3, 1.7 + 1.3 * fuse + 0.8 * ding, RED, 0.16 + 0.34 * fuse + 0.45 * ding * (0.5 + fuse));
  for (const d of [0, 0.09]) {
    const u = clamp01((since.warns - d) / 0.36);
    if (u > 0 && u < 1) s.ring(g.x, g.y + 0.3, 1 + (1.4 + 1.8 * fuse) * u, 0.09 * (1 - u) + 0.02, mix3(GOLD, RED, 0.35 + 0.65 * fuse), 1 - u);
  }
}
