import { clamp, clamp01, lerp, smooth } from "../../../../shared/math.ts";
import { GUESTS } from "../../../../sim/tuning.ts";
import type { Maitre } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { BONE, GOLD, INK, PALE, RED } from "../../../palette.ts";
import { Frame } from "../../frame.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";

const COAT: Rgb = [0.06, 0.08, 0.14];
const LEAF: Rgb = [0.24, 0.34, 0.1];
const BRASS: Rgb = [0.42, 0.3, 0.12];

/** How far his arms are out, and the rest of what he is about. */
export interface Manners {
  /** 0 to 1 as he makes up his mind. */
  winds: number;
  /** 0 folded, 1 out as far as you are. Nobody sees him do it: they are in, and then they are out. */
  out: number;
  /** 0 as he has just struck, 1 when it is all put away again. */
  folded: number;
  /** Which way his arms go, from his shoulder, with his own front at 0; and how long they have to be. */
  aim: number;
  far: number;
}
/** Nobody is out of his reach, and that is what his sleeves are for. But he has nothing to say to those who are holding still, and stops well short. */
const SHORT = 1.5;
const how: Manners = { winds: 0, out: 0, folded: 1, aim: 0, far: 1 };
/** Where you were when he struck: he is quick, but he does not change his mind. */
const struckAt = new WeakMap<GuestMind, { aim: number; far: number }>();

export function mannersOf(g: Maitre, m: GuestMind, now: Senses): Manners {
  const { FOLD, STRIKE } = GUESTS.MAITRE;
  how.winds = g.mood === "strikes" ? clamp01(1 - g.clock / STRIKE) : 0;
  const since = g.mood === "folds" ? FOLD - g.clock : FOLD;
  how.folded = clamp01(since / FOLD);
  how.out = g.mood === "folds" ? 1 - smooth(clamp01((since - 0.3) / 1.2)) : 0;
  let hit = struckAt.get(m);
  if (!hit || since < 0.05 || g.mood !== "folds") {
    const [dx, dy] = [(now.youX - g.x) * -g.side - 0.2, now.youY - g.y - 0.84];
    struckAt.set(m, (hit = { aim: Math.atan2(dy, Math.max(0.6, dx)), far: clamp(Math.hypot(dx, dy) / 1.95, 1, now.taut > 0 ? SHORT : 11) }));
  }
  how.aim = hit.aim;
  // Only for the moment that he is all arms.
  how.far = lerp(1, hit.far, clamp01(1 - (since - 0.12) / 0.18));
  return how;
}

const at = new Frame();

export function drawMaitre(s: ShapeBatch, g: Maitre, m: GuestMind, now: Senses): void {
  const { aim, far, folded, out, winds } = mannersOf(g, m, now);
  const lean = 0.12 * winds - 0.25 * out;
  if (m.left === 0) s.limb(g.x + g.side * 0.8, g.y - 2.4, g.x - g.side * 0.55, g.y - 2.4, 0.07, 0.06, BRASS, 1.1, 0.8);
  at.set(g.x, g.y, m.left * 5 * g.side - g.side * lean * -1, -g.side, 1);
  s.shade(g.x, g.y, 2, 0.35);
  for (const [k, f] of [[0.36, 0.26], [-0.3, -0.48], [0.5, 0.34], [-0.4, -0.36]] as const) {
    at.limb(s, 0, -0.5, k, -1.25, 0.12, 0.08, COAT, 1.2);
    at.limb(s, k, -1.25, f, -2.25, 0.08, 0.055, COAT, 1.2);
    at.limb(s, f, -2.27, f + 0.18, -2.29, 0.07, 0.05, INK, 1.4, 0.9);
  }
  at.limb(s, -0.12, -0.4, -0.6, -1.6, 0.27, 0.08, LEAF, 1.1, 0.4);
  at.limb(s, -0.2, -0.3, -0.82, -1.85, 0.2, 0.05, COAT, 1.3);
  at.limb(s, 0, -0.4, 0.08, 0.75, 0.28, 0.27, COAT, 1.3);
  at.limb(s, 0.2, -0.3, 0.26, 0.75, 0.1, 0.12, BONE, 0.7);
  at.limb(s, 0.22, 1, 0.28, 1.45, 0.1, 0.08, LEAF, 1.1);
  at.limb(s, 0.12, 1.02, 0.34, 1.02, 0.12, 0.12, PALE, 0.7);
  // His head goes where you go; nothing else does.
  const look = clamp01((now.youY - g.y) / 20 + 0.5) * 0.1;
  at.limb(s, 0.3, 1.78 + look, 0.44, 1.38 + look, 0.27, 0.06, LEAF, 1.1, 0.5);
  at.line(s, 0.4, 1.95, 0.5, 2.5, 0.03, 0.02, INK, 1);
  at.line(s, 0.5, 2.5, 0.05, 2.85, 0.02, 0.01, INK, 1);
  for (const u of [0.14, 0.5]) {
    at.ball(s, u, 1.76 + look, 0.16, [0.5, 0.62, 0.26], 0.8, 1, 0.1 + 0.2 * winds);
    at.ball(s, u + 0.05, 1.74 + look, 0.06, winds > 0 ? RED : INK, 0, 0.9, winds * 1.5);
  }
  at.line(s, 0.32, 1.46 + look, 0.6, 1.52 + look, 0.035, 0.015, INK, 1);
  for (const o of [0, 1]) {
    // Folded in three, or flung out in one.
    // Straight at you, however he leans.
    const [c, n] = [Math.cos(aim + lean * out), Math.sin(aim + lean * out)];
    const [bx, by] = [lerp(0.64, 0.2 + c * 0.75 * far, out), lerp(0.22 + 0.3 * winds, 0.84 + n * 0.75 * far, out)];
    const [cx, cy] = [lerp(0.52, 0.2 + c * 1.5 * far, out), lerp(1.04 + 0.45 * winds, 0.84 + n * 1.5 * far, out)];
    const [dx, dy] = [lerp(0.72, 0.2 + c * 2 * far, out), lerp(0.48 + 0.6 * winds, 0.84 + n * 2 * far, out)];
    const z = o * 0.12 * out;
    at.limb(s, 0.2, 0.84, bx, by + z, 0.15, 0.12, COAT, 1.3);
    at.limb(s, bx, by + z, cx, cy + z, 0.13, 0.08, LEAF, 1.1, 0.4);
    at.limb(s, cx, cy + z, dx, dy + z, 0.08, 0.02, PALE, 0.8);
    if (o) at.limb(s, bx - 0.12, by, bx - 0.1, by - 0.95 + 0.4 * (1 - folded) * Math.sin(m.clock * 9), 0.17, 0.15, PALE, 0.7);
  }
}

/** His eyes, and then his hands. Afterwards his buttons, which go out one by one as he does himself up. */
export function shineMaitre(s: ShapeBatch, g: Maitre, m: GuestMind, now: Senses): void {
  if (m.left > 0) return;
  const { aim, far, folded, out, winds: hands } = mannersOf(g, m, now);
  const o = -g.side;
  // His eyes are on you before his hands are: go by him now, and he has you.
  const winds = Math.max(hands, 0.55 * g.watches);
  if (winds > 0) {
    // He rears back as he makes up his mind.
    const [ex, ey] = [g.x + o * ((m.modelled ? 0.1 : 0.35) - 0.2 * winds), g.y + 1.76 + 0.12 * winds];
    const k = winds * winds;
    for (const u of [-0.24, 0.24]) s.glow(ex + u, ey, 0.4 + 0.45 * k, RED, 0.35 + 0.5 * k);
    // He is looking at you, and nobody else.
    s.line(ex, ey, now.youX, now.youY, 0.02 + 0.05 * k, 0.03 + 0.05 * k, RED, 0.12 + 0.6 * k, 0.9);
    s.ring(now.youX, now.youY, 2.6 - 1.4 * winds, 0.06, RED, 0.2 + 0.6 * k);
    s.glow(g.x + o * 0.4, g.y + 1 + 0.4 * winds, 0.6 + 0.4 * k, RED, 0.2 + 0.45 * k);
  }
  if (g.mood !== "folds") return;
  const since = folded * GUESTS.MAITRE.FOLD;
  if (since < 0.28) {
    const k = 1 - since / 0.28;
    const [sx, sy] = [g.x + o * 0.2, g.y + 0.84];
    const reach = (1.95 * far + 0.2) * out;
    for (let i = 0; i < 4; i++) {
      const a = aim + (i - 1.5) * 0.07;
      s.line(sx + o * Math.cos(a) * 0.8, sy + Math.sin(a) * 0.8, sx + o * Math.cos(a) * reach, sy + Math.sin(a) * reach, 0.02, 0.1 * k, i % 3 ? PALE : RED, 0.7 * k, 0.9);
    }
    s.glow(sx + o * Math.cos(aim) * reach, sy + Math.sin(aim) * reach, 1.2, RED, 0.6 * k);
  }
  for (let i = 0; i < 4; i++) {
    const lit = clamp01((1 - folded) * 4 - i);
    s.ball(g.x + o * (0.36 + 0.02 * i), g.y - 0.16 + i * 0.26, 0.05 + 0.02 * lit, GOLD, 0, 0, 1.5 * lit, lit);
    s.glow(g.x + o * 0.38, g.y - 0.16 + i * 0.26, 0.3, GOLD, 0.4 * lit);
  }
}
