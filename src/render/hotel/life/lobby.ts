/** Lobby: something goes by behind the gates; the keys shiver on their hooks when it does. */
import type { Rgb } from "../../engine/colour.ts";
import { KEY } from "../../engine/shapeBatch.ts";
import { hookAt } from "../doorways/lobby.ts";
import type { Life } from "./life.ts";
import { habit, ring } from "./life.ts";

const TIN: Rgb = [0.42, 0.36, 0.28];
/** How often the building shudders, in seconds. */
const SHUDDER = 8.5;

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

  room({ s, t, calm, mood }, foot, open) {
    const since = t % SHUDDER;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      if (r === 1 && c === 5) continue;
      const [x, y] = hookAt(r, c);
      const own = 11 + ((r * 7 + c * 5) % 6);
      const a = ring(since - 0.3 - c * 0.07 - r * 0.03, own, 1.5) * 0.34 * calm + Math.sin(t * 0.7 + c + r * 2) * 0.02;
      s.cutout(KEY, x + Math.sin(a) * 0.42, foot - y - 0.08 - Math.cos(a) * 0.42, 0.42, ((r + c * 3) % 5) * 0.2 - 0.4, a, TIN, 1, 1.2);
    }
    // One ring, too quiet to hear.
    const b = ring(since - 0.9, 46, 4) * 0.03 * calm;
    s.limb(-2.72 + b, foot + 4.06, -2.28 + b, foot + 4.06, 0.28, 0.28, [0.5, 0.44, 0.36], 0.8, 1.6);
    s.ball(-2.5 + b * 1.6, foot + 4.42, 0.07, [0.6, 0.52, 0.42], 0.6, 1.4);
    s.glow(-2.62, foot + 4.24, 0.3, mood.warm, 0.3 * open + 0.5 * Math.max(0, Math.abs(b) * 20));
  }
};
