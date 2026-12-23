/** Lobby: something goes by behind the gates, and there is still a clerk on nights. */
import type { Rgb } from "../../engine/colour.ts";
import { KEY } from "../../engine/shapeBatch.ts";
import { hookAt } from "../doorways/lobby.ts";
import type { Life } from "./life.ts";
import { habit, ring } from "./life.ts";
import { beat, blink, during, little } from "./little.ts";

const TIN: Rgb = [0.42, 0.36, 0.28];
export const lobby: Life = {
  wall({ s, t, calm, mood }, top, f, id) {
    if (f === 1) return;
    const foot = top - 13;
    // The lamp down the corridor is older than the wiring.
    const k = (f ? 0.5 : 1) * mood.lamps * (0.8 + 0.2 * Math.sin(t * 1.7 + id) * calm);
    s.glow(0.6, foot + 2.4, 2.2, mood.warm, 0.1 * k);
    const u = habit(t, 19, 6.5, id * 0.37);
    if (u < 0) return;
    // Somebody tall, taking care on the carpet.
    const x = (u * 2 - 1) * (id % 2 ? 4.4 : -4.4);
    const near = Math.sin(u * Math.PI);
    s.shade(x, foot + 3.4, 1.5, 0.75 * near);
    s.shade(x, foot + 5.4, 0.9, 0.6 * near);
  },

  behind: 3.75,
  /** The night clerk. He has a guest; he rings for somebody to see to it; nobody has come for sixty years. */
  room({ s, t, calm, mood }, foot, open, seen) {
    const DING = 1.75;
    const since = seen > DING ? seen - DING : -1;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      if (r === 1 && c === 5) continue;
      const [x, y] = hookAt(r, c);
      const own = 11 + ((r * 7 + c * 5) % 6);
      // They hear the bell from left to right.
      const a = ring(since - 0.1 - c * 0.07 - r * 0.03, own, 1.5) * 0.34 * calm + Math.sin(t * 0.7 + c + r * 2) * 0.02;
      s.cutout(KEY, x + Math.sin(a) * 0.42, foot - y - 0.08 - Math.cos(a) * 0.42, 0.42, ((r + c * 3) % 5) * 0.2 - 0.4, a, TIN, 1, 1.2);
    }
    const b = ring(since, 40, 3) * 0.05 * calm;
    const push = during(seen, DING - 0.06, DING, 0.08) * 0.07;
    s.limb(-2.72 + b, foot + 4.06, -2.28 + b, foot + 4.06, 0.28, 0.28, [0.5, 0.44, 0.36], 0.8, 1.6);
    s.ball(-2.5 + b * 1.6, foot + 4.42 - push, 0.07, [0.6, 0.52, 0.42], 0.6, 1.4);
    s.glow(-2.62, foot + 4.24, 0.3, mood.warm, 0.3 * open + 0.5 * Math.max(0, Math.abs(b) * 12));

    const up = beat(seen, 0.35, 0.75) + ring(seen - 0.75, 9, 5) * 0.08 - beat(seen, 5, 5.7) * 1.05;
    if (up <= 0) return;
    const reach = during(seen, 1.25, 2.05, 0.3);
    const shrug = during(seen, 4, 4.7);
    const [x, y] = [-1.1 - reach * 0.4, foot + 2.45 + up * 1.2];
    // At you, at the bell, at you; then along the empty corridor, one way and the other.
    const look = reach > 0.1 ? -1 : during(seen, 2.6, 3.1) - during(seen, 3.4, 3.8);
    little(s, {
      x, y, k: 1.3, dir: look * 0.8, gaze: look, tilt: reach * 0.2, wide: blink(t, 1) * (1 + during(seen, 2.2, 2.6) * 0.2),
      hands: [
        x - 0.55 + (-2.5 - x + 0.55) * reach, foot + 3.8 + reach * 0.72 - push + shrug * 0.5,
        x + 0.55 + shrug * 0.2, foot + 3.8 + shrug * 0.5
      ]
    });
  }
};
