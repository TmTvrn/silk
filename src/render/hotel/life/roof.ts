/** Roof: nothing up here belongs to her. The weather goes by, and the wheels remember going round. */
import { wrap } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { WINDER } from "../doorways/roof.ts";
import type { Life, Moment } from "./life.ts";
import { habit, ring, TAU } from "./life.ts";
import { beat, blink, during, little } from "./little.ts";

const IRON: Rgb = [0.05, 0.05, 0.064];
const CLOUD: Rgb = [0.6, 0.55, 0.62];
const DAWN: Rgb = [1, 0.84, 0.74];

/** The gear in each painted storey: where, and how big. As in floors/roof.ts. */
export const WHEELS = [{ x: -2.8, r: 3.7 }, null, { x: 2.6, r: 3 }] as const;
/** The bulbs that still come on, on the back of the sign. */
const BULBS = [[-5.4, 6.2], [0.6, 4.4], [5.9, 7.7]] as const;

function spokes({ s, piece }: Moment, x: number, y: number, r: number, n: number, a0: number): void {
  piece("spokes", { x, y, angle: a0, size: r * 0.95 }, () => {
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU;
      const [c, k] = [Math.cos(a) * r, Math.sin(a) * r];
      s.limb(x + c * 0.18, y + k * 0.18, x + c * 0.93, y + k * 0.93, r * 0.05, r * 0.036, IRON, 1, 0.3);
    }
    s.ball(x, y, r * 0.2, IRON, 0.9, 0.5);
    s.ball(x, y, r * 0.07, [0.16, 0.15, 0.18], 0.7, 1);
  });
}

export const roof: Life = {
  wall(m, top, f, id) {
    const { s, t, calm, mood } = m;
    // One long cloud to a storey, going the same way as all the others.
    const x = wrap(t * 0.22 * (0.3 + 0.7 * calm) + id * 11.3, 34) - 17;
    for (let i = 0; i < 4; i++) s.shade(x + i * 2.3, top - 8 + Math.sin(i * 2.1 + id) * 0.9, 2.6 + ((i * 7) % 3) * 0.6, 0.1, CLOUD);
    const gear = WHEELS[f];
    // The wind does it.
    if (gear) spokes(m, gear.x, top - 6.8, gear.r, 8, (f ? -1 : 1) * (t * 0.12 * (0.3 + 0.7 * calm) + Math.sin(t * 0.31 + id) * 0.25) + id);
    else BULBS.forEach(([bx, by], i) => {
      const u = habit(t, 13 + i * 4, 7, i * 0.4 + id * 0.2);
      if (u >= 0) s.glow(bx, top - by, 0.9, mood.warm, 0.34 * Math.min(1, Math.sin(u * Math.PI) * 2) * (0.8 + 0.2 * Math.sin(t * 6) * calm));
    });
  },

  /** Nobody has told the smallest of them what that is. It would like to know whether it bites. */
  room(m, foot, open, seen) {
    const { s, t, calm } = m;
    // One notch at a time, and a little back.
    const every = 2.8;
    const n = Math.floor(t / every);
    const since = t - n * every;
    const settle = since < 0.12 ? since / 0.12 : 1 + ring(since - 0.12, 17, 5) * 0.4 * calm;
    spokes(m, WINDER.x, foot + WINDER.y, WINDER.r, 6, -((n % 60) + settle) * (TAU / 60));
    // It is getting lighter while you look at it.
    s.glow(2.4, foot + 5, 5.4, DAWN, (0.1 + 0.16 * Math.min(1, seen / 6)) * open);
    for (let i = 0; i < 7; i++) {
      const u = habit(t, 8 + i, 7, i * 0.37);
      if (u >= 0) s.glow(2.1 - u * 2 + Math.sin(t * 0.5 + i * 2) * 0.5 * calm, foot + 1 + ((i * 3.7) % 7) + u, 0.09, DAWN, 0.8 * Math.sin(u * Math.PI) * open);
    }

    // A hand in; and out again, at once. A look at the hand. And then the rest of it.
    const tries = during(seen, 1.35, 1.75, 0.22);
    const again = during(seen, 3, 3.9, 0.45);
    const fright = during(seen, 1.86, 2, 0.1);
    const into = beat(seen, 3.7, 5);
    const bask = beat(seen, 5.3, 6.4);
    const x = 4.75 - beat(seen, 0.2, 1) * 0.75 + fright * 0.22 - into * 1.5;
    const y = foot + 0.5 + into * 0.24;
    const reach = Math.max(tries, again);
    const checks = during(seen, 2.1, 2.7);
    little(s, {
      x, y, k: 1.35, dir: bask > 0.4 ? 0 : -0.85, walk: beat(seen, 0.2, 1) * 0.7 + into * 1.2, heed: checks * -0.6 + bask * 0.8,
      low: fright * 0.7 - reach * 0.2 + bask * (0.55 + Math.sin(t * 1.3) * 0.08 * calm), tilt: reach * 0.12 - fright * 0.2, wide: blink(t, 8) * (1 + fright * 0.35 - bask * 0.9),
      hands: into > 0.6 ? undefined : [x - 0.45 - reach * 0.75 + checks * 0.12, y + 0.5 + reach * 0.5 + checks * 0.5, x + 0.5, y + 0.4]
    });
  }
};
