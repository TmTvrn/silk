import { retain } from "../../shared/lists.ts";
import { clamp, clamp01, damp, distance, ease, vary } from "../../shared/math.ts";
import type { Larva } from "../../sim/types.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";
import { drawMoth } from "../props/moth.ts";

/** Who has a small one with them, and who will not be hurried out of bed. */
const WITH_A_LITTLE_ONE = 16;
const DANCERS: readonly number[] = [9, 10, 15];
const SLUGGARDS: readonly number[] = [0, 4, 5];
/** Going up past you, a glimmer comes off the wings. */
const DUST = 7;

export interface Flyer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  id: number;
  size: number;
  /** Which way round you it goes, how far off, and where it has got to. */
  turn: number;
  far: number;
  round: number;
  /** When it finds its wings, and when it has seen enough of you. */
  wakes: number;
  leaves: number;
  beat: number;
  spread: number;
  lean: number;
  trail: number[];
}

/**
 * Whoever you have just let out, trying their wings: a wet drop, a panic, and
 * then all at once the knack of it. They come once round you, to see who it
 * was, and then they are off.
 */
export class FreedMoths {
  readonly items: Flyer[] = [];
  /** They are on the stage, and only their light is drawn. */
  modelled = false;

  release(x: number, y: number, vx: number, id: number): void {
    this.add(x, y, vx, id, 0.6, 0);
    if (id === WITH_A_LITTLE_ONE) this.add(x + 0.7, y - 0.4, vx, id + 0.5, 0.36, 0.3);
  }
  clear(): void {
    this.items.length = 0;
  }

  private add(x: number, y: number, vx: number, id: number, size: number, late: number): void {
    const wakes = 0.42 + vary(id, 11) * 0.14 + (SLUGGARDS.includes(id) ? 0.3 : 0) + late;
    this.items.push({
      x, y, vx, vy: 2.5, age: 0, id, size, wakes,
      turn: vary(id, 12) > 0.5 ? 1 : -1, far: 2.7 + vary(id, 13) * 0.9, round: 0,
      leaves: wakes + 1.7 + (DANCERS.includes(id) ? 1.2 : 0),
      beat: id, spread: 0.08, lean: 0, trail: []
    });
  }

  update(larva: Larva, scrollSpeed: number, dt: number): void {
    if (dt <= 0) return;
    for (const f of this.items) {
      f.age += dt;
      if (f.age < f.wakes) this.tumble(f, dt);
      else this.fly(f, larva, dt);
      f.x += f.vx * dt;
      f.y += (f.vy - scrollSpeed * 0.55) * dt;
      f.lean += (clamp(f.vx * -0.06, -0.6, 0.6) + (f.age < f.wakes ? Math.sin(f.age * 13) * 0.35 : 0) - f.lean) * damp(9, dt);
      f.trail.push(f.x, f.y);
      if (f.trail.length > DUST * 6) f.trail.splice(0, 2);
    }
    retain(this.items, (f) => f.y < 32 && f.y > -30 && f.age < 9);
  }

  /** Out, and down, with everything going at once and none of it any use. */
  private tumble(f: Flyer, dt: number): void {
    const panic = ease((f.age - 0.16) * 6);
    f.beat += dt * (14 + 62 * panic);
    f.spread += (0.1 + 0.42 * panic - f.spread) * damp(12, dt);
    f.vx += (Math.sin(f.age * 19 + f.id) * 26 * panic - f.vx * 2) * dt;
    f.vy += (-15 + 12 * panic) * dt;
  }

  private fly(f: Flyer, larva: Larva, dt: number): void {
    const since = f.age - f.wakes;
    // A little bob to you, and gone.
    if (f.age >= f.leaves && f.age - dt < f.leaves) f.vy -= 9;
    f.spread += (1 - f.spread) * damp(7, dt);
    f.beat += dt * (21 + 16 * (1 - ease(since)));
    let ax = f.x + f.turn * 2;
    let ay = f.y + 12;
    let hurry = 10;
    if (f.age < f.leaves && larva.state !== "dead") {
      if (f.round === 0) f.round = Math.atan2(f.y - larva.y, f.x - larva.x);
      f.round += f.turn * 3.7 * dt;
      ax = larva.x + Math.cos(f.round) * f.far;
      ay = larva.y + 0.6 + Math.sin(f.round) * f.far * 0.8;
      hurry = 15;
    }
    const d = distance(ax - f.x, ay - f.y) || 1;
    const speed = Math.min(hurry, d * 6) * ease(since * 3);
    const k = damp(6, dt);
    f.vx += (((ax - f.x) / d) * speed + Math.sin(f.age * 5 + f.id) * 1.6 - f.vx) * k;
    f.vy += (((ay - f.y) / d) * speed - f.vy) * k;
  }

  draw(s: ShapeBatch): void {
    for (const f of this.items) {
      const found = clamp01((f.age - f.wakes) * 3);
      const joy = 1 - clamp01((f.age - f.wakes) / 3);
      for (let i = 1; i < DUST; i++) {
        const j = f.trail.length - i * 12;
        if (j < 0) break;
        s.glow(f.trail[j] as number, (f.trail[j + 1] as number) - i * 0.07, 0.3 * f.size + 0.12, GOLD, 0.34 * found * (1 - i / DUST));
      }
      s.glow(f.x, f.y, 3.4 * f.size, GOLD, 0.1 + 0.16 * joy);
      // The one bright moment it all comes right.
      const ping = (f.age - f.wakes) * 3.2;
      if (ping > 0 && ping < 1) s.ring(f.x, f.y, 0.6 + 2 * ease(ping), 0.03, PALE, 0.5 * (1 - ping));
      if (!this.modelled) drawMoth(s, f.x, f.y, f.size, f.spread, f.beat, 1, f.lean);
    }
  }
}
