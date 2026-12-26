import { clamp01, ease } from "../../../../shared/math.ts";
import { GUESTS } from "../../../../sim/tuning.ts";
import type { Sleeper } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { BONE, INK, PALE, RED, WET } from "../../../palette.ts";
import { Frame } from "../../frame.ts";
import type { GuestMind } from "../mind.ts";

const FELT: Rgb = [0.56, 0.42, 0.52];
const KNIT: Rgb = [0.24, 0.34, 0.55];
const SUIT: Rgb = [0.6, 0.52, 0.4];
/** Its eyes: where they are, how large, and when each of them opens. */
const EYES = [[-0.22, 0.02, 0.17, 0.08], [0.43, 0.25, 0.09, 0.26], [0.22, 0.02, 0.17, 0.4], [-0.43, 0.25, 0.09, 0.52]] as const;
const at = new Frame();

/** Somebody small in a handkerchief on a thread, with a sock for a cap. */
export function drawSleeper(s: ShapeBatch, g: Sleeper, m: GuestMind): void {
  const { clock: t } = m;
  const breath = Math.sin(t * 1.7);
  const fury = g.awake ? ease((g.clock - 0.62) / 0.18) : 0;
  const jump = g.awake ? Math.sin(clamp01((g.clock - 0.4) / 0.2) * Math.PI) : 0;
  const lean = fury * Math.max(-0.5, Math.min(0.5, m.vx * -0.05));
  at.set(g.x, g.y + jump * 0.3, m.left > 0 ? m.left * 7 * g.side : g.awake ? lean : 0.12 + Math.sin(t * 0.8) * 0.06, 1 - 0.03 * breath, 1 + 0.045 * breath + 0.14 * jump);
  if (!g.awake) {
    s.line(g.x, g.y + 1.5, g.x, g.y + 48, 0.03, 0.03, BONE, 0.8);
    for (const side of [-1, 1]) s.line(g.x, g.y + 1.5, g.x + side * 0.95, g.y + 0.4, 0.03, 0.03, BONE, 0.8);
  }
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    const row = i >> 1;
    const kick = Math.sin(t * 26 + row * 2.1 + side) * 0.22 * fury;
    const [u, v] = g.awake ? [side * (0.85 - row * 0.12), -0.1 - row * 0.4 + kick + (row === 0 ? 0.4 * fury : 0)] : [side * (0.4 - row * 0.05), -0.55 - row * 0.12];
    at.limb(s, side * 0.32, -0.3 - row * 0.18, u, v, 0.1, 0.12, i % 3 ? KNIT : SUIT);
  }
  at.ball(s, 0, -0.44, 0.44, SUIT);
  at.limb(s, -0.1, 0.06, 0.1, 0.06, 0.55, 0.55, FELT);
  if (!g.awake) for (let i = 0; i < 6; i++) {
    const [a, b] = [i / 3 - 1, (i + 1) / 3 - 1];
    s.limb(g.x + a * 0.92, g.y + 0.35 - 1.1 * (1 - a * a), g.x + b * 0.92, g.y + 0.35 - 1.1 * (1 - b * b), 0.12, 0.12, WET, 0.8);
  }
  // The cap goes on with what the rest of it has stopped doing.
  const flap = g.awake ? jump * 0.7 - lean + 0.1 * Math.sin(t * 19) : 0.05 * breath;
  at.limb(s, -0.42, 0.45 + jump * 0.25, 0.42, 0.45 + jump * 0.25, 0.12, 0.12, PALE, 0.8);
  at.limb(s, 0, 0.62 + jump * 0.25, 0.4, 1.12 + flap * 0.5, 0.36, 0.2, KNIT);
  at.limb(s, 0.4, 1.12 + flap * 0.5, 0.78, 0.88 + flap, 0.2, 0.09, KNIT);
  at.ball(s, 0.83, 0.74 + flap, 0.17, PALE);

  for (const [u, v, r, from] of EYES) {
    const open = m.left > 0 || !g.awake ? 0 : ease((g.clock - from) / 0.09);
    if (open < 0.1) at.line(s, u - r, v - 0.02, u + r, v - 0.02, 0.035, 0.035, INK, 1);
    else {
      at.ball(s, u, v, r * (0.6 + 0.4 * open) * (1 + 0.25 * jump), PALE, 0.3, 0.4, 0.3);
      at.ball(s, u, v - 0.02, r * 0.55, INK, 0, 1);
    }
  }
  if (g.awake) for (const side of [-1, 1]) at.limb(s, side * 0.06, 0.2 + 0.12 * (1 - fury), side * 0.4, 0.34, 0.05, 0.03, INK, 0);
  at.ball(s, 0, -0.21, g.awake ? 0.08 + 0.07 * fury : 0.05 + 0.02 * breath, INK, 0);
}

/** A bubble that comes and goes with its breath, and a few Zs. It bursts, and then what shines is its eyes. */
export function shineSleeper(s: ShapeBatch, g: Sleeper, m: GuestMind): void {
  const { clock: t } = m;
  if (m.left > 0) return;
  if (!g.awake) {
    const r = 0.1 + 0.26 * (0.5 + 0.5 * Math.sin(t * 1.7 - 0.5));
    s.pearl(g.x + 0.1 + r * 0.8, g.y - 0.2 - r * 0.3, r, WET, 0.25, 0.55);
    s.ring(g.x + 0.1 + r * 0.8, g.y - 0.2 - r * 0.3, r, 0.02, PALE, 0.4);
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.27 + i / 3) % 1;
      const k = 0.1 + 0.15 * u;
      const x = g.x + 0.75 + u * 0.7 + 0.12 * Math.sin(u * 9);
      const y = g.y + 0.75 + u * 1.7;
      const a = 0.85 * Math.sin(u * Math.PI);
      s.line(x - k, y + k, x + k, y + k, 0.035, 0.035, PALE, a, 0.4);
      s.line(x + k, y + k, x - k, y - k, 0.035, 0.035, PALE, a, 0.4);
      s.line(x - k, y - k, x + k, y - k, 0.035, 0.035, PALE, a, 0.4);
    }
    return;
  }
  const burst = m.since.stirs / 0.25;
  if (burst < 1) {
    s.ring(g.x + 0.35, g.y - 0.3, 0.35 + 0.5 * burst, 0.04, PALE, 1 - burst);
    for (let i = 0; i < 6; i++) s.ball(g.x + 0.35 + Math.cos(i * 1.05) * burst * 0.9, g.y - 0.3 + Math.sin(i * 1.05) * burst * 0.9, 0.05, PALE, 0, 1, 0.5, 1 - burst);
  }
  // Every eye that opens is a little red light.
  for (const [u, v, r, from] of EYES) {
    const open = clamp01((g.clock - from) / 0.1);
    s.glow(g.x + u, g.y + v, r * 2.4, RED, 0.3 * open);
  }
  const cross = ease((g.clock - 0.5) / 0.3);
  s.glow(g.x, g.y, 1.9 + 0.2 * Math.sin(t * 18), RED, 0.32 * cross);
  if (g.clock < GUESTS.SLEEPER.STIR) for (const side of [-1, 0, 1]) s.line(g.x + side * 0.4, g.y + 1.55, g.x + side * 0.65, g.y + 1.95, 0.06, 0.03, RED, cross, 0.5);
}
