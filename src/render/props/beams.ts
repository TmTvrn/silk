/** Beams across the shaft, wrapped in wire. Each floor breaks something of its own. */
import type { Barrier } from "../../sim/types.ts";
import type { Rgb } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, RED } from "../palette.ts";
import { EDGE, IRON, drawBarb, quirk } from "./ironwork.ts";

/** The stretch of beam to be drawn. */
interface Span {
  s: ShapeBatch;
  x0: number;
  x1: number;
  y: number;
  /** Its length. */
  w: number;
  id: number;
  /** How far whatever hangs from it is swinging. */
  swing: number;
}
/** A straight bar the length of the span, `dy` from its middle. */
type Bar = (dy: number, r: number, c?: Rgb) => void;
/** Something every `step` or so along the span. */
type Along = (step: number, f: (x: number, i: number) => void) => void;
type Beam = (span: Span, bar: Bar, along: Along) => void;

/** The hotel's own ironwork, riveted. */
const joist: Beam = ({ s, y }, bar, along) => {
  bar(0, 0.32);
  along(1.4, (x) => s.ball(x, y + 0.04, 0.09, EDGE, 0.6, 0.8));
};

/** A curtain pole, still with some curtain. */
const curtainPole: Beam = ({ s, y, id, swing }, bar, along) => {
  along(1.5, (x, i) => {
    if (quirk(id, i) < 0.4) return;
    const l = 0.8 + quirk(id, i + 9) * 1.1;
    const c: Rgb = [0.3, 0.31, 0.35];
    s.limb(x, y - 0.2, x + swing + 0.1, y - l, 0.22, 0.08, c, 0.4, 0, 0, 0.85);
    s.limb(x + 0.3, y - 0.2, x + swing + 0.36, y - l * 0.8, 0.18, 0.05, c, 0.4, 0, 0, 0.85);
  });
  bar(0, 0.24);
  along(1.2, (x) => s.ring(x, y, 0.36, 0.05, EDGE, 0.4));
};

/** A meat rail. */
const meatRail: Beam = ({ s, y, swing }, bar, along) => {
  bar(0.12, 0.17);
  bar(-0.2, 0.1);
  along(1.9, (x, i) => {
    if (i % 2) return;
    const k = swing * 1.2;
    s.limb(x, y, x + k, y - 0.95, 0.055, 0.055, IRON, 1.5, 0.8);
    s.limb(x + k, y - 0.95, x + k + 0.3, y - 1.2, 0.055, 0.05, IRON, 1.5, 0.8);
    s.limb(x + k + 0.3, y - 1.2, x + k + 0.46, y - 0.84, 0.05, 0.012, RED, 1, 0.8, 0.5);
  });
};

/** An arm of the big chandelier. */
const chandelierArm: Beam = ({ s, y, swing }, bar, along) => {
  bar(0, 0.2, [0.1, 0.07, 0.045]);
  along(2.1, (x, i) => {
    s.ball(x, y, 0.36, [0.1, 0.07, 0.045], 1, 0.6);
    s.line(x + 0.5, y - 0.2, x + 0.5 + swing, y - 1.1, 0.02, 0.02, EDGE, 0.8);
    for (let k = 0; k < 3; k++) s.ball(x + 0.5 + swing * (0.4 + k * 0.3), y - 0.45 - k * 0.32, 0.1 - k * 0.015, [0.3, 0.27, 0.27], 1.2, 1.6, 0.05 + 0.03 * (i & 1));
  });
};

/** A bough. It broke off, and she wired it back. */
const bough: Beam = ({ s, x0, y, w, id }) => {
  let px = x0;
  let py = y;
  const n = Math.max(3, Math.round(w / 1.1));
  for (let i = 1; i <= n; i++) {
    const nx = x0 + (w * i) / n;
    const ny = i === n ? y : y + (quirk(id, i) - 0.5) * 0.44;
    s.limb(px, py, nx, ny, 0.3, 0.28, [0.05, 0.042, 0.036], 0.9, 0.1);
    s.line(px, py + 0.17, nx, ny + 0.17, 0.03, 0.03, EDGE, 0.55);
    if (quirk(id, i + 20) > 0.5) {
      const o = quirk(id, i + 30) > 0.5 ? 1 : -1;
      s.limb(nx, ny, nx + 0.5, ny + o * 0.95, 0.12, 0.03, [0.05, 0.042, 0.036], 0.9, 0.1);
    }
    px = nx;
    py = ny;
  }
};

/** The side of a cot. */
const cotSide: Beam = ({ s, y }, bar, along) => {
  bar(0.3, 0.13);
  bar(-0.3, 0.13);
  along(0.7, (x) => s.limb(x, y - 0.3, x, y + 0.3, 0.07, 0.07, IRON, 1, 0.3));
};

/** A beam off the loom, pegged. */
const loomBeam: Beam = ({ s, y }, bar, along) => {
  bar(0, 0.36, [0.06, 0.046, 0.036]);
  along(1.1, (x) => {
    s.limb(x, y - 0.5, x, y + 0.5, 0.06, 0.06, [0.09, 0.07, 0.055], 1, 0.3);
    s.line(x + 0.3, y - 0.3, x + 0.42, y + 0.32, 0.03, 0.03, BONE, 0.6);
  });
};

/** Girder. */
const girder: Beam = ({ s, y }, bar, along) => {
  bar(0.3, 0.12);
  bar(-0.3, 0.12);
  along(0.9, (x, i) => {
    const o = i % 2 ? 1 : -1;
    s.limb(x - 0.42, y - 0.28 * o, x + 0.42, y + 0.28 * o, 0.075, 0.075, IRON, 1, 0.3);
  });
};

/** From the Lobby up. */
const BEAMS: readonly Beam[] = [joist, curtainPole, meatRail, chandelierArm, bough, cotSide, loomBeam, girder];

/** One beam from x0 to x1, with its wire and the thorns in it. */
export function drawBeam(s: ShapeBatch, n: Barrier, floor: number, swing: number, hot: number): void {
  const { x0, x1, y, id } = n;
  for (let x = x0 + 0.6; x < x1; x += 1.7) s.shade(x, y, 1.7, 0.42);
  s.glowLine(x0, y, x1, y, 0.85, 0.85, RED, 0.05 + 0.05 * hot);
  const w = x1 - x0;
  const bar: Bar = (dy, r, c = IRON) => {
    s.limb(x0, y + dy, x1, y + dy, r, r, c, 1, 0.35);
    s.line(x0, y + dy + r * 0.62, x1, y + dy + r * 0.62, 0.035, 0.035, EDGE, 0.7);
  };
  const along: Along = (step, f) => {
    const n = Math.max(1, Math.floor(w / step));
    for (let i = 0; i < n; i++) f(x0 + ((i + 0.5) * w) / n, i);
  };
  (BEAMS[floor] ?? joist)({ s, x0, x1, y, w, id, swing }, bar, along);
  // Wire, wound round and round, and the thorns in it.
  const count = Math.max(3, Math.round((x1 - x0) / 0.62));
  const step = (x1 - x0) / count;
  for (let i = 0; i < count; i++) {
    const x = x0 + (i + 0.5) * step;
    if (i % 2) s.line(x - step * 0.8, y - 0.42, x + step * 0.8, y + 0.42, 0.035, 0.035, EDGE, 0.75);
    const up = i % 2 ? 1 : -1;
    const lean = (quirk(id, i) - 0.5) * 0.7;
    drawBarb(s, x, y + up * 0.26, up * 1.5708 + lean, 0.52 + quirk(id, i + 40) * 0.2, hot);
  }
}
