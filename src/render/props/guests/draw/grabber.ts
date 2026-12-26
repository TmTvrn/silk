import { clamp, clamp01, ease, vary } from "../../../../shared/math.ts";
import type { Grabber } from "../../../../sim/types.ts";
import { GUESTS } from "../../../../sim/tuning.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { BONE, GOLD, INK, PALE, RED } from "../../../palette.ts";
import type { Hung } from "../../brood/brood.ts";
import type { Bearing, Coat } from "../../brood/drawSpiderling.ts";
import { drawSpiderling } from "../../brood/drawSpiderling.ts";
import type { Senses } from "../../senses.ts";
import { carried, threadX } from "../carry.ts";
import type { GuestMind } from "../mind.ts";
import { blink } from "../puppet/doll.ts";

/** Not on duty, so its eyes are not red. */
const EVENING: Coat = { shell: INK, silk: [0.7, 0.62, 0.5], eye: [0.9, 0.55, 0.16], glare: 0.12 };
const SIZE = 1.3;

const bearing: Bearing = {
  id: 0, clock: 0, splay: 0, hide: 0, reach: 0, beg: 0, pose: 0, tuck: 0, reel: 0, grip: 0, gazeX: 0, gazeY: 0, lids: 0, trail: 0, foot: 0, tap: 0, wind: 0
};
const hung: Hung = { x: 0, y: 0, angle: 0, size: SIZE, squash: 0, tailX: 0, tailY: 0 };
/** Which side of the thread it is on, and how hard it is pulling this instant, 0 to 1. */
const pull = { side: 1, k: 0 };

/** Reaching for it with its gloves on; or braced against it, and pulling, hand over hand. */
export function grabbing(g: Grabber, m: GuestMind, now: Senses): { hung: Hung; bearing: Bearing; pull: typeof pull } {
  const { x, y } = carried(m, g.x, g.y, 0.2);
  pull.side = vary(g.id, 3) > 0.5 ? 1 : -1;
  // A long pull, and a short one to get its breath.
  const beat = (m.clock * 2.1) % 1;
  pull.k = g.on && m.left === 0 ? (beat < 0.3 ? ease(beat / 0.3) : 1 - ease((beat - 0.3) / 0.7)) : 0;
  const off = clamp(threadX(now, y) - x, -4, 4);
  const near = g.on ? 1 : clamp01(1.4 - Math.abs(off) / 4) * (now.taut > 0 || m.alert > 0.3 ? 1 : 0.3);
  const snatch = g.on ? 0 : clamp01(g.clock / GUESTS.GRABBER.TAKES);
  hung.x = g.on ? x + (m.left > 0 ? 0 : off) + pull.side * (1.08 + 0.42 * pull.k) : x + Math.sign(off) * 0.35 * snatch;
  hung.y = y + (g.on ? -0.32 * pull.k : Math.sin(m.clock * 2.3) * 0.12 + 0.2 * snatch);
  // Lying back on it, with its feet to whatever is there.
  hung.angle = (g.on ? -pull.side * (0.8 + 0.6 * pull.k) : clamp(off * 0.12, -0.5, 0.5) + Math.sin(m.clock * 1.4 + g.id) * 0.1) + m.left * 9 * pull.side + m.rock.at * 0.05;
  hung.squash = 0.2 * pull.k - 0.14 * snatch;
  const b = bearing;
  b.id = g.id;
  b.clock = m.clock;
  b.reach = g.on ? 1 : near;
  b.beg = 0;
  b.splay = m.left > 0 ? 1 : m.since.acts < 0.2 ? 0.6 : 0;
  // Its eyes go up the line and down it, and to you.
  const toYou = Math.max(0.3, Math.hypot(now.youX - x, now.youY - y));
  b.gazeX = g.on ? -pull.side : clamp(off / 1.4, -1, 1);
  b.gazeY = g.on ? 0.1 - 0.3 * pull.k : clamp((now.youY - y) / toYou, -1, 1) * 0.4;
  b.lids = clamp01(blink(m.clock, 3.1) + 0.55 * pull.k);
  b.trail = clamp(-m.vx * 0.03, -0.3, 0.3);
  b.foot = 2 + (Math.floor(m.clock * 1.3) % 2) * 4;
  b.tap = g.on ? pull.k * 0.4 : Math.max(0, Math.sin(m.clock * 8.2)) * 0.6;
  b.wind = m.clock * (g.on ? 0.25 : 0.02);
  return { hung, bearing, pull };
}

export function drawGrabber(s: ShapeBatch, g: Grabber, m: GuestMind, now: Senses): void {
  const { hung: h, pull: { side } } = grabbing(g, m, now);
  drawSpiderling(s, h.x, h.y, h.angle, SIZE * 0.95, h.squash, bearing, EVENING);
  // Gloves, buttoned to the elbow.
  for (const o of [-1, 1]) {
    const flap = Math.sin(m.clock * 9 + o) * 0.08;
    const tx = g.on ? h.x - side * 1.02 : h.x + o * 0.36 + bearing.gazeX * 0.3;
    const ty = g.on ? h.y + 0.1 + o * 0.24 * (0.6 + bearing.lids) : h.y - 0.85 + flap;
    const sx = h.x + (tx - h.x) * 0.45 + (g.on ? 0 : o * 0.2);
    const sy = h.y + (ty - h.y) * 0.45;
    s.limb(sx, sy, tx, ty, 0.1, 0.075, PALE, 0.8, 0.4);
    s.ball(tx, ty, 0.14, PALE, 0.8, 0.4);
    s.limb(tx, ty, tx + (g.on ? -side * 0.12 : o * 0.1), ty - 0.14, 0.05, 0.04, PALE, 0.8, 0.4);
  }
}

/** What it has pulled through its hands so far hangs below it; and where it holds the line, the line is as good as full. */
export function shineGrabber(s: ShapeBatch, g: Grabber, m: GuestMind, now: Senses): void {
  if (!g.on || m.left > 0) return;
  const { hung: h, pull: { k, side } } = grabbing(g, m, now);
  const x = threadX(now, h.y);
  // Not till it is there.
  if (Math.abs(h.x - x) > 1.6) return;
  // In at one hand and out at the other, in hanks, and well clear of its face. Every pull is a longer one.
  for (let i = 0; i < 3; i++) {
    const deep = 1 + 0.45 * i + 0.4 * k + 0.12 * Math.sin(m.clock * 2 + i);
    const over = side * (0.24 + 0.1 * i) * (i % 2 ? -1 : 1);
    let [px, py] = [x, h.y - 0.1];
    for (let n = 1; n <= 9; n++) {
      const t = n / 9;
      const qx = x + over * Math.sin(t * Math.PI * 2) * -1 + over * 0.5 * t + Math.sin(t * Math.PI) * 0.1 * Math.sin(m.clock * 3 + i);
      const qy = h.y - 0.1 - Math.sin(t * Math.PI) * deep;
      s.line(px, py, qx, qy, 0.032, 0.032, BONE, 0.95);
      [px, py] = [qx, qy];
    }
  }
  s.glow(x, h.y, 0.45 + 0.25 * k, GOLD, 0.25 + 0.3 * k);
  // Every pull runs down the line to you: it may have hold of it a long way up, out of sight.
  const beat = (m.clock * 2.1) % 1;
  const from = h.y - 0.4;
  const long = from - now.youY - 0.9;
  if (long > 0) {
    const [y0, y1] = [from - long * beat, from - long * Math.max(0, beat - 1.6 / (long + 1.6))];
    const fades = 1 - beat ** 4;
    s.line(threadX(now, y0), y0, threadX(now, y1), y1, 0.12, 0.03, PALE, 0.8 * fades, 0.8);
    s.glow(threadX(now, y0), y0, 0.8, GOLD, 0.55 * fades);
  }
  // It is coming down to you, and when it gets there it is all over.
  const close = clamp01(1 - (g.y - now.youY - 1.3) / 4);
  if (close > 0) s.line(x, h.y - 0.4, threadX(now, now.youY), now.youY + 0.8, 0.05, 0.03, RED, 0.8 * close, 0.8);
  if (close > 0) s.glow(x, h.y, 0.9, RED, 0.5 * close);
}
