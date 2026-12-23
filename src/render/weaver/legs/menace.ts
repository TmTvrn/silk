/**
 * What her legs say before she does something to you, and after. Each is a shape
 * of its own, so that it can be told at a glance, small, with no colour in it:
 *
 *   spit   everything out of the way of her head: arms flung up and wide
 *   drop   drawn up tight on her own line, with a spear hanging out of the bottom
 *   yank   both arms run out down your line, the rest braced wide against it
 *   weave  leaning right over, with a back leg out behind her, paying out thread
 *   claws  a pair of open tongs round you, shutting
 *
 * Each gathers the other way first, is held, goes, and is a while getting over it.
 */
import { clamp01, distance, ease, lerp, smooth } from "../../../shared/math.ts";
import { BITE } from "../../../sim/tuning.ts";
import type { Goal } from "./gait.ts";
import type { Reach } from "./reach.ts";
import { free, hold, rope } from "./reach.ts";

/** The last of a windup, when she is quite still but for this. */
const tremble = (r: Reach, much: number): number => r.posture.still ? 0 : Math.sin(r.t * 33 + r.i * 2.1) * much * ease((r.k - 0.55) * 3);

/** With no arms left, one back leg does for one and the other has to keep hold of the building. */
const isSpare = (r: Reach): boolean => r.arm && !(r.i === 3 && (r.sim.weaver.legHp[7] as number) > 0);

export function spitWindup(r: Reach): Goal | null {
  const { pair, k } = r;
  if (pair === 0) {
    // Down and in, and then up like horns.
    if (r.sim.weaver.modeTime < 0.05) return free(r, 3.4, -5.2, 24, 0.8);
    const draw = ease(k * 1.2);
    return free(r, 6.5 + 0.8 * draw, 5.4 + 1.1 * draw + tremble(r, 0.09), 19, 0.6);
  }
  // With no forelegs it is whatever she can spare, and it goes out sideways, all the way.
  if (isSpare(r)) return free(r, 7.6 + 0.8 * ease(k * 1.4), 4.4 + tremble(r, 0.09), 19, 0.6);
  // The next pair comes forward to carry her.
  return pair === 1 ? hold(r, 7.4, -2.2, 4.5) : null;
}

export function spit(r: Reach): Goal | null {
  const { modeTime: t } = r.sim.weaver;
  if (!isSpare(r) || t > 0.36) return null;
  if (r.pair === 3) return free(r, 6 - t * 6, 7.4, 26, 0.55);
  return t < 0.13 ? free(r, 7.6, 6.6, 30, 0.6) : free(r, 5, -4.6, 13, 0.55);
}

export function dropWindup(r: Reach): Goal | null {
  const { sim: { weaver: w }, side, k, posture } = r;
  if (r.arm && r.pair === 0) {
    // Thrown open, and then shut: one point, straight down.
    if (w.modeTime < 0.07) return free(r, 5.6, -0.8, 28, 0.8);
    const sink = ease((k - 0.5) * 3);
    return { kind: "free", x: posture.x + side * (1.5 - 0.25 * sink), y: posture.y - 5.3 - 0.4 * sink + tremble(r, 0.1), rate: 27, damping: 0.72 };
  }
  if (r.arm) return { kind: "free", x: posture.x + side * 1.6, y: posture.y - 5 + tremble(r, 0.1), rate: 22, damping: 0.72 };
  // The rest of her climbs up into itself; at the very last she lets go.
  if (w.modeLength - w.modeTime < 0.09) return free(r, 2.4 + r.pair * 0.3, 5.4 + r.pair, 18, 0.7);
  return rope(([0, 2.9, 1.9, 0.9][r.pair] as number) + (side > 0 ? 0.4 : 0), true);
}

/** Her claws go before her, and the rest of her legs are left behind. */
export const drop = (r: Reach): Goal => r.arm
  ? { kind: "free", x: r.posture.x + r.side * 1.3, y: r.posture.y - 5.7, rate: 34, damping: 0.8 }
  : free(r, 3.2 - r.pair * 0.5, 6 + r.pair * 1.2, 30, 0.8);

export function dropped(r: Reach): Goal {
  const { modeTime: t } = r.sim.weaver;
  // Caught, with a jolt, on whatever was there; and the arms go on a little without her.
  // One of them hangs lower than the other, and stirs. She has had the breath knocked out of her.
  const low = ease((t - 0.25) * 1.4) * (r.side > 0 ? 1.3 : 0.5);
  if (isSpare(r)) return t < 0.12 ? free(r, 6.2, -3.4, 30, 0.6) : free(r, 4.8 - low, -5 - low + 0.16 * Math.sin(t * 5.4 + r.side), 7 + r.side, 0.32);
  if (r.pair === 3) return r.side < 0 && r.sim.weaver.legHp[7] as number > 0 && t > 0.3 ? hold(r, 5.6, 7.4, 5) : rope(2.8);
  return hold(r, r.pair === 1 ? 8 : 6.8, (r.pair === 1 ? 3 : 6.6) - (r.side > 0 ? 1.4 : 0), 5);
}

export function climbBack(r: Reach): Goal | null {
  // Kick off, and let the spool take her: the legs only have to stay out of its way.
  if (r.pair === 3) return rope(3);
  if (r.k > 0.62 - r.pair * 0.08) return null;
  const late = r.side > 0 ? 0.5 : 0;
  return r.k < 0.1 ? free(r, 3.6 + r.pair * 1.9, -7 + r.pair * 2.7 + late, 26, 0.8) : free(r, 2.4 + r.pair * 1.5 + late, -6 + r.pair * 2.7, 11, 0.5);
}

/** A point on your line, this far along it from her hands, and this far to one side. */
function along({ sim: { larva: l }, palm, side }: Reach, far: number, off: number, rate: number, damping = 0.75): Goal {
  const dx = l.x - palm.x;
  const dy = l.y - palm.y;
  const d = distance(dx, dy) || 1;
  const r = Math.min(far, Math.max(0.6, d - 1.1));
  return { kind: "free", x: palm.x + (dx / d) * r + side * off, y: palm.y + (dy / d) * r, rate, damping };
}

/** Hand over hand down your line: a quick reach, a long pull. */
function handOverHand(r: Reach, cycle: number, near: number, far: number): Goal {
  const v = (cycle + (r.side > 0 ? 0.5 : 0)) % 1;
  if (v < 0.3) return along(r, lerp(near, far, smooth(v / 0.3)), 0.12 + Math.sin((v / 0.3) * Math.PI) * 1.1, 30);
  return along(r, lerp(far, near, smooth((v - 0.3) / 0.7)), 0.08, 34);
}

export function yankWindup(r: Reach): Goal | null {
  const { pair, k } = r;
  if (!isSpare(r)) return pair === 1 ? hold(r, 8, 1.8, 5) : pair === 2 ? hold(r, 6.4, 5, 5) : null;
  const far = (pair === 0 ? 5.6 : 3.4) - (r.side > 0 ? 0 : 1.9);
  // Out along it at once; two pulls to take up the slack; and then the whole weight of her, held.
  if (k < 0.2) return along(r, far, 0.1 + 1.2 * Math.max(0, 1 - k * 8), 25, 0.8);
  if (k < 0.62) return handOverHand(r, (k - 0.2) * 2.4 + 0.3, far - 2.4, far);
  return along(r, far + tremble(r, 0.12), 0.08, 26, 0.8);
}

/** In to her chest with everything she has. */
export const yank = (r: Reach): Goal | null => isSpare(r) ? along(r, r.side > 0 ? 0.9 : 2, 0.5, 30, 0.7) : null;
export const reel = (r: Reach): Goal | null => isSpare(r) ? handOverHand(r, r.t * 1.25, 1, r.pair === 0 ? 4.8 : 3) : null;

export function stagger(r: Reach): Goal | null {
  const { pair, i, k, t } = r;
  // They come back to her one at a time, the back ones first.
  if (k > 0.86 - pair * 0.06) return null;
  if (i === 7 && r.sim.legsLeft > 1) return rope(1.7);
  const limp = Math.sin(t * 3.1 + i * 1.9) * 0.45;
  return free(r, ([3.3, 5, 5.2, 3.9][pair] as number) + limp * 0.6, ([-5.8, -4.2, -1.6, 0.6][pair] as number) + limp, 6.5 + pair * 0.8, 0.26);
}

export function bitten(r: Reach): Goal | null {
  const { arm, i, pair, sim: { larva: l, clawing, weaver: w }, posture, t } = r;
  if (clawing && (arm || pair === 1)) {
    // Open, wide as they go; and then shut, on where you are.
    const shut = clamp01(1 - ((w.modeLength - w.modeTime) / BITE.CLAW_TELL) * 4);
    const [out, up] = pair === 1 ? [7.6, 1.5] : [6.4, -3.6];
    return {
      kind: "free", x: lerp(r.hip[0] + r.side * out, l.x + r.side * 0.4, shut), y: lerp(r.hip[1] + up, l.y, shut) + Math.sin(t * 47 + i) * 0.08,
      rate: shut > 0 ? 40 : 24, damping: 0.62
    };
  }
  if (pair !== 0) return pair === 3 ? null : hold(r, pair === 1 ? 8 : 6.2, pair === 1 ? 0.6 : 5.6);
  // Batting at something she cannot quite reach.
  const swat = Math.pow(Math.max(0, Math.sin(t * 5.2 + (r.side > 0 ? 1.7 : 0))), 3);
  return { kind: "free", x: lerp(posture.x + r.side * 5, l.x + r.side * 1.5, swat), y: lerp(posture.y - 2.8, l.y - 0.6, swat), rate: 21, damping: 0.6 };
}

/** Raking you off her: straight through where you are, once the bite is over. `rake` runs from 1 to 0. */
export function rake(r: Reach): Goal {
  const u = 1 - r.temper.rake;
  return { kind: "free", x: r.posture.x + r.side * (5.6 - 9.4 * smooth(u)), y: r.posture.y - 1.2 - 4.6 * Math.sin(u * 2.6), rate: 40, damping: 0.7 };
}

/** Drawing it out of herself in long pulls, with the leg nearest the wall it is tied to, and all her weight on the other. */
export function weaveWindup(r: Reach): Goal | null {
  const { pair, side, sim, tip, k } = r;
  const from = sim.mind.weaveFrom;
  const near = side === from;
  if (pair === 0) return near ? hold(r, 6.6, -3, 4.4) : hold(r, 3.6, -6.6, 4.4);
  if (pair < 3) return hold(r, pair === 1 ? 7.8 : 5.4, pair === 1 ? (near ? 1.6 : -0.6) : near ? 4 : 6.4, 4.4);
  const lone = (sim.weaver.legHp[side > 0 ? 3 : 7] as number) <= 0;
  if (!near && !lone) return rope(3.4, true);
  // Back to the spinnerets for more, twice; and then out as far as it will go, and held there.
  const u = k > 0.58 ? 1 : smooth(Math.abs(Math.sin(k * 5.42 + 0.35)));
  return { kind: "free", x: tip.x + from * (1 + 5.4 * u), y: tip.y + 0.7 + 1.3 * u + tremble(r, 0.08), rate: 24, damping: 0.65 };
}

export function weave(r: Reach): Goal | null {
  const { modeTime: t } = r.sim.weaver;
  if (r.pair !== 3 || t > 0.46) return null;
  // Crossed, and flung apart: there.
  return t < 0.1
    ? { kind: "free", x: r.tip.x - r.side * 0.7, y: r.tip.y + 0.9, rate: 34, damping: 0.8 }
    : { kind: "free", x: r.tip.x + r.side * 5, y: r.tip.y - 0.7, rate: 26, damping: 0.5 };
}
