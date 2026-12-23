/** What she spits, the ring that says where, and what it leaves on the brick. */
import { clamp01, distance, vary } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Bolt, SlimePatch } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, RED, WET } from "../palette.ts";

/** Arcs that close on where it will land as she commits. */
export function drawAim(s: ShapeBatch, sim: Sim): void {
  if (sim.windingUp !== "spit" || sim.larva.state === "fling") return;
  const w = sim.weaver;
  const m = sim.mouth;
  const k = w.modeTime / w.modeLength;
  const a = (w.aimLocked ? 1 : 0.4 + 0.3 * k) * 0.85;
  s.ring(w.aimX, w.aimY, 2.5 - 1.55 * k * k, w.aimLocked ? 0.06 : 0.035, RED, a);
  const u = clamp01(k * 1.4);
  const x = m.x + (w.aimX - m.x) * u;
  const y = m.y + (w.aimY - m.y) * u;
  s.line(m.x, m.y, x, y, 0.012, 0.035, RED, 0.8 * a, 0.5);
  s.glow(x, y, 0.5, RED, 0.6 * a);
}

export function drawBolts(s: ShapeBatch, bolts: readonly Bolt[], t: number): void {
  for (const b of bolts) {
    const v = distance(b.vx, b.vy);
    const ux = b.vx / v;
    const uy = b.vy / v;
    const len = Math.min(3.6, b.age * 26);
    s.glowLine(b.x, b.y, b.x - ux * len, b.y - uy * len, 0.95, 0.25, RED, 0.5);
    for (let i = 0; i < 3; i++) {
      const o = (i - 1) * 0.2;
      const wv = Math.sin(t * 40 + i * 2) * 0.09;
      s.line(b.x - uy * o, b.y + ux * o, b.x - ux * len * 0.9 - uy * (o * 0.3 + wv), b.y - uy * len * 0.9 + ux * (o * 0.3 + wv), 0.075, 0.02, BONE, 0.9, 0.1, 0);
    }
    // One stretched drop, wobbling as it goes.
    const wag = Math.sin(t * 34) * 0.12;
    const back = Math.min(1.5, len);
    const mx = b.x - ux * back * 0.5 - uy * wag;
    const my = b.y - uy * back * 0.5 + ux * wag;
    s.limb(mx, my, b.x - ux * back + uy * wag, b.y - uy * back - ux * wag, 0.25, 0.05, WET, 0.7, 1.3, 0.25);
    s.limb(b.x, b.y, mx, my, 0.43, 0.27, WET, 0.7, 1.4, 0.35);
  }
}

/** Slime on brick: soaked into the wall and slowly running down it. */
export function drawSlimePatch(s: ShapeBatch, p: SlimePatch): void {
  s.shade(p.side * ARENA.HALF_WIDTH, p.y - 0.2, 1.7, 0.4);
  s.slime(p.side * ARENA.HALF_WIDTH, p.y, -p.side, vary(p.id, 1) * 40, p.age, Math.min(1, p.age * 6), WET);
}
