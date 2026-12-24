/** What she spits, and the ring that says where. */
import { approach, clamp01, distance, ease, lerp } from "../../../shared/math.ts";
import type { Sim } from "../../../sim/sim.ts";
import type { Bolt } from "../../../sim/types.ts";
import { spitAngles } from "../../../sim/weaver/attacks.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, PALE, RED, WET } from "../../palette.ts";
import type { Wet } from "./wet.ts";

/** Seconds it takes to click shut once she has chosen. */
const CLICK = 0.1;

/** Arcs that close on where it will land, and click shut as she commits. */
export class Aim {
  private shut = 0;

  update(sim: Sim, dt: number): void {
    this.shut = sim.windingUp === "spit" && sim.weaver.aimLocked ? approach(this.shut, 1, dt / CLICK) : 0;
  }

  draw(s: ShapeBatch, sim: Sim): void {
    if (sim.windingUp !== "spit" || sim.larva.state === "fling") return;
    const w = sim.weaver;
    const m = sim.mouth;
    const k = w.modeTime / w.modeLength;
    const shut = ease(this.shut);
    const a = (w.aimLocked ? 1 : 0.4 + 0.3 * k) * 0.85;
    const r = 2.5 - 1.55 * k * k;
    s.ring(w.aimX, w.aimY, r, lerp(0.035, 0.06, shut), RED, a);
    // Four teeth, coming round to bite.
    const turn = (1 - shut) * (0.785 + 1.6 * (1 - k));
    const click = Math.sin(this.shut * Math.PI) * 0.16;
    for (let i = 0; i < 4; i++) {
      const c = Math.cos(turn + i * 1.5708);
      const n = Math.sin(turn + i * 1.5708);
      const from = r + 0.12 + click;
      const to = r - lerp(0.12, 0.34, shut) + click;
      s.line(w.aimX + c * from, w.aimY + n * from, w.aimX + c * to, w.aimY + n * to, 0.045, 0.012, RED, a, 0.4);
    }
    const u = clamp01(k * 1.4);
    // The others of a volley go where they go, whether or not you are there: fainter, and no teeth to them.
    const reach = distance(w.aimX - m.x, w.aimY - m.y);
    const angles = spitAngles(sim);
    angles.forEach((way, i) => {
      if (i === (angles.length - 1) / 2) return;
      const ox = m.x + Math.cos(way) * reach;
      const oy = m.y + Math.sin(way) * reach;
      s.line(m.x, m.y, lerp(m.x, ox, u), lerp(m.y, oy, u), 0.012, 0.03, RED, 0.7 * a, 0.5);
      s.ring(ox, oy, lerp(1.5, 0.95, k), lerp(0.03, 0.05, shut), RED, 0.75 * a * u);
    });
    const x = m.x + (w.aimX - m.x) * u;
    const y = m.y + (w.aimY - m.y) * u;
    s.line(m.x, m.y, x, y, 0.012, 0.035, RED, 0.8 * a, 0.5);
    s.glow(x, y, 0.5, RED, 0.6 * a);
  }
}

/** Whether there is something real for the next that she spits. */
export const spat = { modelled: false };

/** Heavy in front, stringy behind, and never the same shape twice. */
export function drawBolts(s: ShapeBatch, bolts: readonly Bolt[], t: number): void {
  for (const b of bolts) {
    const { len, ux, uy } = flight(b);
    // Once it is modelled this comes over it, and is thinner for that: it still has to be seen that it will hurt.
    s.glowLine(b.x, b.y, b.x - ux * len, b.y - uy * len, 0.95, 0.25, RED, spat.modelled ? 0.34 : 0.5);
    for (let i = 0; i < 3; i++) {
      const o = (i - 1) * 0.2;
      const wv = Math.sin(t * 40 + i * 2) * 0.09;
      const from = spat.modelled ? Math.min(1.4, len * 0.5) : 0;
      s.line(b.x - ux * from - uy * o, b.y - uy * from + ux * o, b.x - ux * len * 0.9 - uy * (o * 0.3 + wv), b.y - uy * len * 0.9 + ux * (o * 0.3 + wv), 0.075, 0.02, BONE, 0.9, 0.1, 0);
    }
    if (spat.modelled) continue;
    drawSpit(s, b, t);
    s.ball(b.x - uy * 0.13 - ux * 0.04, b.y + Math.abs(ux) * 0.13 + 0.06, 0.075, PALE, 0, 0, 0.7, 0.8);
  }
}

/** Which way it is going, and how far it has strung out behind. */
function flight(b: Bolt): { ux: number; uy: number; len: number } {
  const v = distance(b.vx, b.vy) || 1;
  return { ux: b.vx / v, uy: b.vy / v, len: Math.min(3.6, b.age * 26) };
}

/** All of it that is wet. */
export function drawSpit(s: Wet, b: Bolt, t: number): void {
  const { len, ux, uy } = flight(b);
  // Drops that cannot keep up.
  for (let i = 1; i <= 3; i++) {
    const back = len * (0.35 + i * 0.2);
    const o = Math.sin(t * 17 + i * 2.6) * 0.16;
    s.ball(b.x - ux * back - uy * o, b.y - uy * back + ux * o, 0.15 - i * 0.028, WET, 0.8, 1.4, 0.25);
  }
  // It swells across as it shortens, and back.
  const wag = Math.sin(t * 34) * 0.12;
  const fat = 1 + Math.sin(t * 27 + b.id) * 0.1;
  const back = Math.min(1.5, len) / fat;
  const mx = b.x - ux * back * 0.5 - uy * wag;
  const my = b.y - uy * back * 0.5 + ux * wag;
  s.limb(mx, my, b.x - ux * back + uy * wag, b.y - uy * back - ux * wag, 0.25, 0.05, WET, 0.7, 1.3, 0.25);
  s.limb(b.x, b.y, mx, my, 0.43 * fat, 0.27, WET, 0.7, 1.4, 0.35);
}
