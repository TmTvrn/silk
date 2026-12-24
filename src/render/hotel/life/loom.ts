/** Loom: it does not need anybody to be here. Throw, wait, beat; throw, wait, beat. */
import { ease } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { WOVEN } from "../doorways/loom.ts";
import type { Life, Moment } from "./life.ts";
import { habit, ring } from "./life.ts";
import { beat, blink, during, little } from "./little.ts";

const WOOD: Rgb = [0.13, 0.1, 0.09];
const TAPE: Rgb = [0.13, 0.1, 0.1];
const THREAD: Rgb = [0.62, 0.6, 0.58];

/** How far down each painted storey it goes across. */
const LANES = [7, 4.4, 4.6] as const;

/** Across, a rest, back, a rest: -1 to 1, slow at both ends. */
function thrown(t: number, every: number): number {
  const u = (t % (every * 2)) / every;
  return u < 1 ? ease(u * 3) * 2 - 1 : 1 - ease((u - 1) * 3) * 2;
}

/** A shuttle with a full pirn in it. It leans into the way it is going. */
function shuttle({ s, piece }: Moment, x: number, y: number, k: number, lean: number): void {
  piece("shuttle", { x, y, angle: Math.atan2(lean * 0.1, 0.8 * k), size: 1.66 * k }, () => {
    s.limb(x - 0.8 * k, y - lean * 0.1, x, y, 0.03 * k, 0.24 * k, WOOD, 0.8, 0.8);
    s.limb(x, y, x + 0.8 * k, y + lean * 0.1, 0.24 * k, 0.03 * k, WOOD, 0.8, 0.8);
    s.limb(x - 0.32 * k, y, x + 0.32 * k, y, 0.11 * k, 0.11 * k, THREAD, 0.5, 0.4);
  });
}

export const loom: Life = {
  wall(m, top, f, id) {
    const { s, t, calm } = m;
    // One thread, taken across the whole shaft.
    const x = thrown(t * (0.4 + 0.6 * calm) + id * 2.7, 5.2) * 7.4;
    const y = top - (LANES[f] ?? 5);
    s.line(-8.6, y + 0.02, x - 0.8, y, 0.03, 0.03, THREAD, 0.55);
    shuttle(m, x, y, 1.1, 0);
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

  /** You are hanging where the body goes. It is only sensible to measure. */
  room(m, foot, open, seen) {
    const { s, t, calm, piece } = m;
    const every = 3.4;
    const go = t * (0.4 + 0.6 * calm);
    const x = thrown(go, every);
    // The batten comes down after every throw, and knocks the thread home.
    const since = go % every;
    const knock = Math.max(0, ring(since - 1.5, 5, 2.6)) * 0.5;
    const y = foot - WOVEN;
    const sx = 1.2 + (x + 1) * 1.35;
    s.line(1.2, y - 0.02, Math.max(1.2, sx - 0.5), y - 0.02, 0.025, 0.025, THREAD, 0.9);
    shuttle(m, sx, y - 0.12, 0.72, x * 0.3);
    const by = y - 1.25 + knock;
    // Its pins stand up from it, so its middle is a little above the wood.
    piece("bar", { x: 0, y: by + 0.27 }, () => {
      s.limb(-4.4, by, 4.4, by, 0.12, 0.12, WOOD, 0.8, 0.5, 0, open);
      for (let i = -6; i <= 6; i++) s.line(i * 0.66, by, i * 0.66, by + 0.42, 0.02, 0.02, [0.3, 0.27, 0.26], 0.6);
    });
    // Every other thread up, and then every other one down.
    const lift = Math.sin((Math.floor(go / every) % 2 ? 1 : -1) * ease(since * 2) * 1.57) * 0.12;
    for (const o of [-1, 1]) s.limb(-4.2, foot + 9.9 + o * (0.2 + lift), 4.2, foot + 9.9 + o * (0.2 + lift), 0.07, 0.07, WOOD, 0.7, 0.4);

    // Down on a thread, with a tape: across; and from top to bottom; and back up to say.
    const drop = beat(seen, 0.35, 1.3) + ring(seen - 1.3, 8, 3.4) * 0.05 - beat(seen, 4.6, 5.6);
    if (drop <= 0.01) return;
    const hy = foot + 11.6 - drop * 7;
    const hx = 1.75 + Math.sin(t * 1.3) * 0.08 * calm;
    const wide = during(seen, 1.6, 2.6, 0.35);
    const tall = during(seen, 2.95, 3.8, 0.35);
    const nod = Math.max(0, Math.sin((seen - 4.05) * 12)) * during(seen, 4.05, 4.5, 0.05);
    s.line(hx, foot + 11.9, hx, hy + 1, 0.025, 0.025, THREAD, 0.8);
    if (wide > 0.02) for (const o of [0, 0.09]) s.line(hx - 0.5, hy + 0.7 - o, hx - 0.5 - wide * 2.9, hy + 0.7 - o + Math.sin(t * 5) * 0.02, 0.022, 0.022, TAPE, 0.9);
    if (tall > 0.02) for (const o of [0, 0.09]) s.line(hx - 0.55 - o, hy + 0.8, hx - 0.55 - o, hy + 0.8 - tall * 2.6, 0.022, 0.022, TAPE, 0.9);
    little(s, {
      x: hx, y: hy, k: 1.25, dir: seen < 3.9 ? -0.7 : 0, heed: -tall, low: nod * 0.35, tilt: Math.sin(t * 1.3 - 0.6) * 0.07 * calm, wide: blink(t, 7) * (1 - during(seen, 1.9, 2.5) * 0.4 - during(seen, 3.2, 3.7) * 0.4),
      hands: [hx - 0.52, hy + 0.72 + tall * 0.1, hx + 0.3, hy + 0.5 + wide * 0.3]
    });
  }
};
