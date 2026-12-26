import type { Snail } from "../../../../sim/types.ts";
import type { Rgb } from "../../../engine/colour.ts";
import { mix3 } from "../../../engine/colour.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { INK, PALE } from "../../../palette.ts";
import { Frame } from "../../frame.ts";
import type { GuestMind } from "../mind.ts";

const SKIN: Rgb = [0.4, 0.38, 0.25];
const TWEED: Rgb = [0.2, 0.17, 0.14];
const LEATHER: Rgb = [0.34, 0.14, 0.06];
const BRASS: Rgb = [0.62, 0.42, 0.16];
const PAPER: Rgb = [0.62, 0.56, 0.42];
const TURNS = 26;
const at = new Frame();

/** An old gentleman on the wall, and all that he owns: `u` runs to his wall, which is 2 away, and `v` up it. */
export function drawSnail(s: ShapeBatch, g: Snail, m: GuestMind): void {
  const { clock: t } = m;
  const slides = g.push > 0;
  const shock = slides ? 1 : Math.exp(-Math.max(0, m.since.acts - 0.35) * 2.4);
  const wobble = slides ? 0 : Math.sin(m.since.acts * 17) * shock * 0.12;
  at.set(g.x, g.y, 0, g.side, 1);
  at.limb(s, 1.75, -2.7, 1.55, -0.6, 0.12, 0.5, SKIN);
  at.limb(s, 1.55, -0.6, 1.5, 1.3, 0.5, 0.45, SKIN);

  // The suitcase, the hatbox, and then the coil that they are strapped to.
  const lag = (slides ? -0.25 : 0) + wobble;
  at.set(g.x, g.y + lag, m.rock.at * 0.04 * g.side, g.side, 1);
  at.limb(s, -4.1, -0.85, -4.1, 0.2, 0.4, 0.4, [0.1, 0.17, 0.22], 1.2);
  for (const u of [-3.2, -2.65]) at.limb(s, u, -1.4, u, 0.4, 0.34, 0.34, TWEED, 1.2);
  for (const v of [-1.1, 0.2]) at.line(s, -4.5, v, -2.3, v, 0.08, 0.08, BRASS, 0.9);
  at.limb(s, -1.35, 1.2, -0.45, 1.2, 0.3, 0.3, PAPER, 1);
  at.limb(s, -1.4, 1.55, -0.4, 1.55, 0.14, 0.14, [0.34, 0.04, 0.07], 1);
  for (let i = 0; i < TURNS; i++) {
    const k = i / TURNS;
    const a = -0.35 - k * 14.4;
    const r = Math.exp(-k * 1.6);
    const u = -0.74 + Math.cos(a) * 1.38 * r;
    const v = -0.3 + Math.sin(a) * 1.38 * r;
    at.ball(s, u, v, 0.72 * r, i % 4 === 2 ? mix3(LEATHER, BRASS, 0.6) : LEATHER, 1.1, 0.5);
  }
  at.limb(s, -2.0, 0.2, -1.7, 0.5, 0.16, 0.16, PAPER, 0.6);
  at.limb(s, -0.5, -1.7, 0, -1.6, 0.17, 0.17, PAPER, 0.6);

  at.set(g.x, g.y, 0.05 * Math.sin(t * 0.7) * g.side, g.side, 1);
  at.limb(s, 1.6, 0.4, 0.8, 1.6, 0.6, 0.46, TWEED, 1);
  at.ball(s, 0.5, 2.1, 0.56, SKIN);
  for (const side of [-1, 1]) {
    const u = 0.5 + side * (0.48 + (slides ? 0.4 : 0));
    const v = 3.2 + 0.25 * shock - (slides ? 0.5 : 0) + 0.05 * Math.sin(t * 0.8 + side);
    at.limb(s, 0.5 + side * 0.28, 2.45, u, v, 0.15, 0.13, SKIN);
    at.ball(s, u, v, 0.28 + 0.08 * shock, PALE, 0.4, 0.5, 0.25);
    at.ball(s, u - 0.06, v - 0.04, 0.12, INK, 0, 1);
    // His lids are never more than half up, unless you have run into him.
    if (shock < 0.5) at.limb(s, u - 0.14, v + 0.16, u + 0.14, v + 0.16, 0.14, 0.14, SKIN);
    at.limb(s, 0.5 + side * 0.06, 1.92, 0.5 + side * 0.6, 1.8 - (slides ? 0.4 : 0), 0.16, 0.04, PALE, 0.8);
  }
  const [mu, mv] = shock > 0.4 ? [0.3 + 0.3 * Math.sin(m.since.acts * 7), 0.9] : [0.02, 3.2];
  s.ring(at.X(mu, mv), at.Y(mu, mv), 0.36, 0.05, BRASS, 0.9);
}

/** The wall smokes under him as he goes, and shows where he has been. */
export function shineSnail(s: ShapeBatch, g: Snail, m: GuestMind): void {
  const wet = g.push > 0 ? 1 : Math.max(0, 1 - m.since.acts * 1.2);
  if (wet <= 0) return;
  const x = g.x + g.side * 1.95;
  for (let i = 0; i < 4; i++) s.glowLine(x - g.side * i * 0.14, g.y - 2.4 - i * 0.2, x - g.side * i * 0.14, g.y - 6 - ((i * 37) % 11) * 0.3, 0.13, 0.03, PALE, 0.2 * wet);
  for (let i = 0; i < 6; i++) {
    const u = (m.clock * 2.6 + i / 6) % 1;
    s.shade(x - g.side * (0.2 + u * 1.1), g.y - 2.6 - u * 2 - i * 0.2, 0.3 + u * 0.6, 0.3 * wet * (1 - u), [0.5, 0.48, 0.42]);
  }
}
