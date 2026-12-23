/** Loom: it does not need anybody to be here. Throw, wait, beat; throw, wait, beat. */
import { ease } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { WOVEN } from "../doorways/loom.ts";
import type { Life } from "./life.ts";
import { habit, ring } from "./life.ts";

const WOOD: Rgb = [0.13, 0.1, 0.09];
const THREAD: Rgb = [0.62, 0.6, 0.58];

/** How far down each painted storey it goes across. */
const LANES = [7, 4.4, 4.6] as const;

/** Across, a rest, back, a rest: -1 to 1, slow at both ends. */
function thrown(t: number, every: number): number {
  const u = (t % (every * 2)) / every;
  return u < 1 ? ease(u * 3) * 2 - 1 : 1 - ease((u - 1) * 3) * 2;
}

/** A shuttle with a full pirn in it. It leans into the way it is going. */
function shuttle(s: ShapeBatch, x: number, y: number, k: number, lean: number): void {
  s.limb(x - 0.8 * k, y - lean * 0.1, x, y, 0.03 * k, 0.24 * k, WOOD, 0.8, 0.8);
  s.limb(x, y, x + 0.8 * k, y + lean * 0.1, 0.24 * k, 0.03 * k, WOOD, 0.8, 0.8);
  s.limb(x - 0.32 * k, y, x + 0.32 * k, y, 0.11 * k, 0.11 * k, THREAD, 0.5, 0.4);
}

export const loom: Life = {
  wall({ s, t, calm }, top, f, id) {
    // One thread, taken across the whole shaft.
    const x = thrown(t * (0.4 + 0.6 * calm) + id * 2.7, 5.2) * 7.4;
    const y = top - (LANES[f] ?? 5);
    s.line(-8.6, y + 0.02, x, y, 0.03, 0.03, THREAD, 0.55);
    shuttle(s, x, y, 1.1, 0);
    // Six bobbins along the beam. One of them is running out.
    const u = habit(t, 7, 3.4, id * 0.3);
    if (u < 0) return;
    const i = (id * 5 + 60) % 6;
    const bx = -11.6 + i * 4.7;
    const roll = Math.sin(u * Math.PI);
    for (let k = 0; k < 3; k++) {
      const v = ((u * 4 + k / 3) % 1) - 0.5;
      s.line(bx - 0.32, top - 3 + v * 1.1, bx + 0.32, top - 2.9 + v * 1.1, 0.03, 0.03, [0.24, 0.22, 0.24], 0.7 * roll * Math.cos(v * 3));
    }
  },

  room({ s, t, calm }, foot, open) {
    const every = 3.4;
    const x = thrown(t * (0.4 + 0.6 * calm), every);
    // The batten comes down after every throw, and knocks the thread home.
    const since = (t * (0.4 + 0.6 * calm)) % every;
    const beat = Math.max(0, ring(since - 1.5, 5, 2.6)) * 0.5;
    const y = foot - WOVEN;
    s.line(1.2, y - 0.02, 1.2 + (x + 1) * 1.35, y - 0.02, 0.025, 0.025, THREAD, 0.9);
    shuttle(s, 1.2 + (x + 1) * 1.35, y - 0.12, 0.72, x * 0.3);
    const by = y - 1.25 + beat;
    s.limb(-4.4, by, 4.4, by, 0.12, 0.12, WOOD, 0.8, 0.5, 0, open);
    for (let i = -6; i <= 6; i++) s.line(i * 0.66, by, i * 0.66, by + 0.42, 0.02, 0.02, [0.3, 0.27, 0.26], 0.6);
    // Every other thread up, and then every other one down.
    const lift = Math.sin((Math.floor((t * (0.4 + 0.6 * calm)) / every) % 2 ? 1 : -1) * ease(since * 2) * 1.57) * 0.12;
    for (const o of [-1, 1]) s.limb(-4.2, foot + 9.9 + o * (0.2 + lift), 4.2, foot + 9.9 + o * (0.2 + lift), 0.07, 0.07, WOOD, 0.7, 0.4);
  }
};
