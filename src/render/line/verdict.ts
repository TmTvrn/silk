/**
 * On a climb the line knows where letting go would take you: a soft mark in the
 * shaft at the top of the throw, a gleam running up toward it when the way is
 * clear, and it dies where a beam crosses.
 */
import { clamp, clamp01, damp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { chargeOf } from "../../sim/larva/charge.ts";
import { lanternNear } from "../../sim/larva/cling.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA, FLING, LARVA, LINE, SOAR } from "../../sim/tuning.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, PALE, RED } from "../palette.ts";

export class Verdict {
  /** How sure it is that the way is clear, 0 to 1. */
  private clear = 0;
  /** How far up the line the first thing in the way is, 0 to 1; 0 is nothing. */
  private blockedAt = 0;
  /** Where the top of the throw would be, in the shaft as it stands now. */
  private readonly top: Point = { x: 0, y: 0 };

  reset(): void {
    this.clear = this.blockedAt = 0;
  }

  update(sim: Sim, dt: number): void {
    const l = sim.larva;
    const ready = sim.act === "fight" && sim.phase === "climb" && l.state === "cling" && l.slime === 0;
    if (ready) reach(sim, this.top);
    const block = ready ? firstBlock(sim, this.top.y - l.y) : Infinity;
    const open = ready && block === Infinity;
    if (block < Infinity) this.blockedAt = block;
    else if (!ready || this.clear > 0.5) this.blockedAt = 0;
    this.clear += ((open ? 1 : 0) - this.clear) * damp(open ? 7 : 14, dt);
  }

  /** `up` finds the point on the line that far from you to her. */
  draw(s: ShapeBatch, sim: Sim, up: (u: number) => Point, t: number): void {
    const loose = chargeOf(sim.larva.tension + sim.larva.overfill) === 0;
    if (this.clear > 0.02) {
      this.drawTop(s, loose);
      this.drawGleam(s, sim, up, loose, t);
    } else if (this.blockedAt > 0) this.drawBlock(s, up, t);
  }

  /** Two short threads tied in a roof over the height you would get to. */
  private drawTop(s: ShapeBatch, loose: boolean): void {
    const { x } = this.top;
    const y = Math.min(this.top.y, ARENA.TOP - 2);
    const c = loose ? BONE : mix3(PALE, GOLD, 0.5);
    const k = this.clear * (loose ? 0.55 : 0.8);
    for (const o of [-1, 1]) {
      s.cord(x, y + 0.3, x + o * 0.75, y - 0.12, 0.05, 0.018, c, k, 0.3, 0, 6, 0.6);
      s.cord(x + o * 0.16, y - 0.14, x + o * 0.62, y - 0.42, 0.028, 0.01, c, k * 0.5, 0.3, 0, 6, 0.6);
    }
    s.glow(x, y, 0.9, c, 0.14 * k);
  }

  private drawGleam(s: ShapeBatch, sim: Sim, up: (u: number) => Point, loose: boolean, t: number): void {
    const seen = clamp01((this.top.y - sim.larva.y) / Math.max(1, sim.mouth.y - sim.larva.y));
    const head = (t * 1.5) % 1.25;
    const colour = mix3(PALE, GOLD, loose ? 0.1 : 0.4);
    for (let i = 0; i < 14; i++) {
      const u = (head - i * 0.022) * seen;
      if (u < 0.01 || u > 0.99) continue;
      const a = up(u);
      const b = up(Math.max(0, u - 0.022 * seen));
      const k = this.clear * (loose ? 0.6 : 1) * (1 - i / 14) * (1 - clamp01((head - 0.95) / 0.3));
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

/** How high letting go now would take you, and where across: the throw as larva/soar.ts flies it, hands off. */
function reach(sim: Sim, top: Point): void {
  const { larva: l } = sim;
  const power = Math.max(FLING.MIN_POWER, l.tension + l.overfill);
  const to = (power < LINE.TAUT && lanternNear(sim)) || sim.weaver;
  const d = Math.hypot(to.x - l.x, to.y - l.y) || 1;
  const speed = SOAR.SPEED + SOAR.SPEED_PER_TENSION * power;
  let vx = ((to.x - l.x) / d) * speed;
  let vy = ((to.y - l.y) / d) * speed;
  let x = l.x;
  let y = l.y;
  const dt = 1 / 60;
  while (vy > 4) {
    vx *= Math.exp(-1.6 * dt);
    vy = (vy - SOAR.GRAVITY * dt) * Math.exp(-SOAR.DRAG * dt);
    x += vx * dt;
    y += vy * dt;
  }
  top.x = clamp(x, -ARENA.HALF_WIDTH + LARVA.RADIUS, ARENA.HALF_WIDTH - LARVA.RADIUS);
  top.y = y;
}

/** The first thing across the line, for as far as letting go would carry you. */
function firstBlock({ larva: l, mouth: m, barriers }: Sim, far: number): number {
  let block = Infinity;
  for (const n of barriers) {
    const dy = n.y - l.y;
    if (dy < 0.4 || dy > far + 1 || dy > m.y - l.y) continue;
    const u = dy / Math.max(1, m.y - l.y);
    const x = l.x + (m.x - l.x) * u;
    if (x > n.x0 - LARVA.RADIUS - 0.35 && x < n.x1 + LARVA.RADIUS + 0.35) block = Math.min(block, u);
  }
  return block;
}
