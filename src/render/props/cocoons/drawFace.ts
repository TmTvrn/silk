import { lerp } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { PALE } from "../../palette.ts";
import type { Frame } from "../frame.ts";
import type { Mouth } from "./guests.ts";
import type { Sleeper } from "./sleeper.ts";

const SIDES = [-1, 1] as const;
const HOLLOW: Rgb = [0.1, 0.066, 0.05];
const SKIN: Rgb = [0.88, 0.79, 0.66];
const BLUSH: Rgb = [0.95, 0.5, 0.36];
const INKY: Rgb = [0.03, 0.02, 0.022];

/** The little window, and who is at it, `v` up the body. */
export function drawFace(s: ShapeBatch, at: Frame, v: number, m: Sleeper): void {
  const { guest: g, wake, hope } = m;
  at.ball(s, 0, v + 0.03, 0.42, HOLLOW, 0.2, 0);
  // It comes up to the glass, so to speak.
  const u = m.gazeX * 0.05 * wake;
  const f = v - 0.03 + m.gazeY * 0.035 * wake + hope * 0.02;
  at.ball(s, u, f, 0.315 + 0.02 * hope, SKIN, 0.45, 0.1, 0.1 + 0.14 * wake);
  for (const o of SIDES) at.ball(s, u + o * 0.2, f - 0.07, 0.06, BLUSH, 0, 0, 0.1, 0.3 + 0.2 * hope);
  drawEyes(s, at, u, f + 0.035, m);
  drawMouth(s, at, u + m.gazeX * 0.02 * wake, f - 0.125, m.dread > 0.5 || m.forlorn > 0.5 ? "wobble" : wake > 0.6 ? g.awake : g.asleep, m);
  // One turn of silk she put across afterwards, to be sure.
  at.line(s, -0.37, v - 0.14, 0, v - 0.22, 0.026, 0.026, [0.62, 0.55, 0.45], 0.85);
  at.line(s, 0, v - 0.22, 0.37, v - 0.13, 0.026, 0.026, [0.62, 0.55, 0.45], 0.85);
}

function drawEyes(s: ShapeBatch, at: Frame, u: number, v: number, m: Sleeper): void {
  const { guest: g, wake } = m;
  for (const o of SIDES) {
    // One eye first.
    const mine = Math.min(1, Math.max(0, wake * 1.7 - (o > 0 ? 0.7 : 0.15)));
    const open = mine * (1 - Math.sin(m.blink * Math.PI)) * (1 - m.dread);
    const x = u + o * 0.125 + m.gazeX * 0.035 * wake;
    const y = v + m.gazeY * 0.03 * wake;
    if (m.dread > 0.5) {
      at.line(s, x + o * 0.055, y + 0.045, x - o * 0.04, y, 0.02, 0.02, INKY, 1);
      at.line(s, x - o * 0.04, y, x + o * 0.055, y - 0.045, 0.02, 0.02, INKY, 1);
    } else if (open < 0.3) {
      // Lashes down; under them it is dreaming.
      const dream = Math.sin(m.clock * 8 + m.id) > 0.4 && Math.sin(m.clock * 0.8 + m.id) > 0.3 ? 0.012 : 0;
      at.line(s, x - 0.06, y + 0.012, x, y - 0.018 + dream, 0.02, 0.022, INKY, 1);
      at.line(s, x, y - 0.018 + dream, x + 0.06, y + 0.012, 0.022, 0.02, INKY, 1);
    } else {
      const r = 0.062 * (1 + 0.3 * m.hope + 0.18 * m.forlorn);
      at.limb(s, x, y - r * 0.25 * open, x, y + r * 0.25 * open, r * lerp(0.7, 1, open), r * open, INKY, 0, 0.8);
      at.ball(s, x + 0.022, y + 0.028, r * 0.3, PALE, 0, 0, 1);
      // What wells up in them as you go on.
      if (m.forlorn > 0.2) at.ball(s, x, y - r * 0.75, r * 0.42 * m.forlorn, PALE, 0, 0.4, 0.4, 0.8);
    }
    const b = m.forlorn > 0.2 ? -1 : g.brow * (0.4 + 0.6 * wake);
    if (Math.abs(b) > 0.15) at.line(s, x - o * 0.055, y + 0.115 - b * 0.03, x + o * 0.06, y + 0.115 + b * 0.028, 0.017, 0.012, INKY, 0.75);
  }
}

function drawMouth(s: ShapeBatch, at: Frame, u: number, v: number, mouth: Mouth, m: Sleeper): void {
  const w = 0.055;
  const breath = Math.sin(m.clock * 1.5);
  switch (mouth) {
    case "open":
      at.ball(s, u, v - 0.01, 0.04 + 0.016 * breath + 0.02 * m.hope, INKY, 0, 0);
      return;
    case "small":
      at.ball(s, u, v, 0.024 + 0.006 * breath, INKY, 0, 0);
      return;
    case "line":
      at.line(s, u - w * 0.7, v, u + w * 0.7, v, 0.014, 0.014, INKY, 0.85);
      return;
    case "wobble":
      at.line(s, u - w, v - 0.012, u - w * 0.3, v + 0.014, 0.014, 0.014, INKY, 0.85);
      at.line(s, u - w * 0.3, v + 0.014, u + w * 0.35, v - 0.006, 0.014, 0.014, INKY, 0.85);
      at.line(s, u + w * 0.35, v - 0.006, u + w, v - 0.014, 0.014, 0.014, INKY, 0.85);
      return;
    default: {
      const k = mouth === "smile" ? -0.028 : 0.026;
      at.line(s, u - w, v, u, v + k, 0.014, 0.015, INKY, 0.9);
      at.line(s, u, v + k, u + w, v, 0.015, 0.014, INKY, 0.9);
    }
  }
}
