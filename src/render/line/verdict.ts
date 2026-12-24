/**
 * On a climb the line knows whether you can let go: a gleam runs up it when the
 * way is clear, and it dies where a beam crosses.
 */
import { clamp01, damp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { LARVA, LINE, SOAR } from "../../sim/tuning.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE, RED } from "../palette.ts";

const REACH = 24;

export class Verdict {
  /** How sure it is that the way is clear, 0 to 1. */
  private clear = 0;
  /** How far up the line the first thing in the way is, 0 to 1; 0 is nothing. */
  private blockedAt = 0;

  reset(): void {
    this.clear = 0;
  }

  update(sim: Sim, dt: number): void {
    const l = sim.larva;
    const ready = sim.act === "fight" && sim.phase === "climb" && l.state === "cling" && l.slime === 0 && l.tension >= LINE.TAUT * 0.8;
    const block = ready ? firstBlock(sim) : Infinity;
    const open = ready && block === Infinity;
    if (block < Infinity) this.blockedAt = block;
    else if (!ready || this.clear > 0.5) this.blockedAt = 0;
    this.clear += ((open ? 1 : 0) - this.clear) * damp(open ? 7 : 14, dt);
  }

  /** `up` finds the point on the line that far from you to her. */
  draw(s: ShapeBatch, sim: Sim, up: (u: number) => Point, t: number): void {
    if (this.clear > 0.02) this.drawGleam(s, sim, up, t);
    else if (this.blockedAt > 0) this.drawBlock(s, up, t);
  }

  private drawGleam(s: ShapeBatch, sim: Sim, up: (u: number) => Point, t: number): void {
    const seen = clamp01(REACH / Math.max(1, sim.mouth.y - sim.larva.y));
    const head = (t * 1.5) % 1.25;
    const colour = mix3(PALE, GOLD, 0.4);
    for (let i = 0; i < 14; i++) {
      const u = (head - i * 0.022) * seen;
      if (u < 0.01 || u > 0.99) continue;
      const a = up(u);
      const b = up(Math.max(0, u - 0.022 * seen));
      const k = this.clear * (1 - i / 14) * (1 - clamp01((head - 0.95) / 0.3));
      s.cord(a.x, a.y, b.x, b.y, 0.08, 0.075, PALE, 0.95 * k, 0.6, i * 0.3, 4.6, 0);
      s.glowLine(a.x, a.y, b.x, b.y, 0.42, 0.42, colour, 0.2 * k);
    }
  }

  private drawBlock(s: ShapeBatch, up: (u: number) => Point, t: number): void {
    const at = this.blockedAt;
    const { x, y } = up(at);
    for (let i = 0; i < 12; i++) {
      const u = at + (i / 12) * (1 - at);
      const a = up(u);
      const b = up(Math.min(1, u + (1 - at) / 12));
      s.line(a.x, a.y, b.x, b.y, 0.07, 0.07, [0.09, 0.08, 0.09], 0.62);
    }
    for (const o of [0.785, 2.356]) s.line(x - Math.cos(o) * 0.42, y - Math.sin(o) * 0.42, x + Math.cos(o) * 0.42, y + Math.sin(o) * 0.42, 0.05, 0.05, RED, 0.9, 0.5);
    s.glow(x, y, 0.8, RED, 0.4 * (0.6 + 0.4 * Math.sin(t * 7)));
  }
}

/** The first thing across the line, for as far as letting go would carry you. */
function firstBlock({ larva: l, mouth: m, barriers }: Sim): number {
  const far = Math.min((SOAR.SPEED + SOAR.SPEED_PER_TENSION * (l.tension + l.overfill)) * 0.62 - 9, 34);
  let block = Infinity;
  for (const n of barriers) {
    const dy = n.y - l.y;
    if (dy < 0.4 || dy > far + 3 || dy > m.y - l.y) continue;
    const u = dy / Math.max(1, m.y - l.y);
    const x = l.x + (m.x - l.x) * u;
    if (x > n.x0 - LARVA.RADIUS - 0.35 && x < n.x1 + LARVA.RADIUS + 0.35) block = Math.min(block, u);
  }
  return block;
}
