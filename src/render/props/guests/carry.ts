/** The game puts some of them from one place to another in no time at all. They cannot do that where people are looking, so they hurry. */
import { clamp, clamp01, smooth } from "../../../shared/math.ts";
import { LINE } from "../../../sim/tuning.ts";
import type { Senses } from "../senses.ts";
import type { GuestMind } from "./mind.ts";

/** Further than this at once and it was moved, and did not go by itself: so far, and as fast as any of them goes for as long as it has been. On a slow machine that is a good way. */
const FAR = 1.6;
const FASTEST = 48;

interface Way {
  x: number;
  y: number;
  /** How far behind itself it still is, when that began, and how it arches on the way. */
  offX: number;
  offY: number;
  since: number;
  /** When it was last seen. */
  seen: number;
}
const ways = new WeakMap<GuestMind, Way>();
const here = { x: 0, y: 0, going: 0 };

/** Where to show somebody the game has at (x, y): there, or on the way there for `takes` seconds. `going` is 1 as it sets off and 0 when it has come. */
export function carried(m: GuestMind, x: number, y: number, takes: number): Readonly<typeof here> {
  let w = ways.get(m);
  if (!w) ways.set(m, (w = { x, y, offX: 0, offY: 0, since: -99, seen: m.clock }));
  let k = left(w, m, takes);
  if (Math.hypot(x - w.x, y - w.y) > FAR + FASTEST * (m.clock - w.seen)) {
    w.offX = w.x + w.offX * k - x;
    w.offY = w.y + w.offY * k - y;
    w.since = m.clock;
    k = 1;
  }
  w.seen = m.clock;
  w.x = x;
  w.y = y;
  here.x = x + w.offX * k;
  here.y = y + w.offY * k;
  here.going = k;
  return here;
}
const left = (w: Way, m: GuestMind, takes: number): number => 1 - smooth(Math.min(1, Math.max(0, (m.clock - w.since) / takes)));

/** Where your thread is at this height, as it is drawn: on the wall you lean out from it a little, and take the thread with you; and until it is tight it sags, as line/thread.ts has it. */
export function threadX(now: Senses, y: number): number {
  const u = clamp01((y - now.youY) / Math.max(1, now.mouthY - now.youY));
  // It takes you a moment to lean out once it is tight.
  const lean = -0.36 * clamp(now.youX / 8, -1, 1) * clamp01((now.taut - LINE.TAUT) / 0.1);
  const straight = (now.youX + lean) * (1 - u) + now.mouthX * u;
  if (now.taut <= 0 || now.taut >= LINE.TAUT) return straight;
  const across = (now.youX - now.mouthX) / Math.max(1, Math.hypot(now.youX - now.mouthX, now.mouthY - now.youY));
  // Down, or in toward the middle when it hangs nearly upright.
  const down = Math.sign(Math.abs(across) > 0.25 ? -across : -now.youX) || 1;
  return straight + down * Math.sqrt(1 - across * across) * (1.15 - (0.45 * now.taut) / LINE.TAUT) * Math.sin(u * Math.PI);
}
