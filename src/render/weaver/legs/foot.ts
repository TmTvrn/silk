/** The end of a leg: two hooks and a pad that sticks. */
import { distance } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE } from "../../palette.ts";
import type { Leg } from "./leg.ts";

/** The drawing of a hook, in shaders/shell.ts. */
const HOOK = 7;
const NONE: Rgb = [0, 0, 0];

export function drawFoot(s: ShapeBatch, l: Leg, side: number, k: number): void {
  const { x, y, load } = l;
  const dx = x - l.ankle[0];
  const dy = y - l.ankle[1];
  const d = distance(dx, dy) || 1;
  // The way it came in, and the way the thing it holds runs.
  const ix = dx / d;
  const iy = dy / d;
  const shut = l.state === "free" ? 0.12 : l.state === "swing" ? 0.12 + 0.5 * Math.max(0, l.step - 0.85) / 0.15 : 0.55 + 0.45 * load;
  const held = l.state === "free" ? 0 : Math.max(0, shut - 0.12) / 0.88;
  const { tx, ty } = l.grip;
  // Across it, away from her.
  let ax = -ty;
  let ay = tx;
  if (ax * ix + ay * iy < 0) {
    ax = -ax;
    ay = -ay;
  }
  if (l.rope) {
    ax = -side;
    ay = 0;
  }
  for (const q of [-1, 1]) {
    // Open, they are held out in front, spread. Shut, they go over the far side of it and dig back in.
    const ox = ix * 0.24 - iy * q * 0.17;
    const oy = iy * 0.24 + ix * q * 0.17;
    const cx = tx * q * 0.16 + ax * 0.13;
    const cy = ty * q * 0.16 + ay * 0.13;
    const kx = x + (ox * (1 - held) + cx * held) * k;
    const ky = y + (oy * (1 - held) + cy * held) * k;
    const ex = kx + ((ix * 0.17 - iy * q * 0.02) * (1 - held) + (ax * 0.13 + tx * q * -0.07) * held) * k;
    const ey = ky + ((iy * 0.17 + ix * q * 0.02) * (1 - held) + (ay * 0.13 + ty * q * -0.07 - 0.07) * held) * k;
    // One stroke of horn from root to point, through the bend.
    const rx = x - ix * 0.06;
    const ry = y - iy * 0.06;
    const across = distance(ex - rx, ey - ry) || 1;
    const bow = ((ex - rx) * (ky - ry) - (ey - ry) * (kx - rx)) / across;
    s.carved(HOOK, rx, ry, ex, ey, 0.42 * k, 0.42 * k, NONE, bow, Math.abs(bow), q + 3, 1);
  }
}

/** Where it lets go, a few threads of it stay behind, and stretch, and part one after another. */
export function drawPeel(s: ShapeBatch, l: Leg, scroll: number): void {
  if (l.peel <= 0) return;
  const { left } = l;
  const y0 = left.alt - scroll * left.pace;
  const far = distance(l.x - left.x, l.y - y0);
  for (let i = 0; i < 3; i++) {
    const a = Math.min(1, (l.peel - i * 0.22) * 3, 2.4 - i * 0.5 - far);
    if (a <= 0) continue;
    const o = (i - 1) * 0.16;
    s.line(left.x + left.tx * o, y0 + left.ty * o, l.x, l.y, 0.02, 0.012, BONE, 0.5 * a);
  }
}

/** The dark it presses into whatever it stands on. */
export function drawContact(s: ShapeBatch, l: Leg): void {
  if (l.state !== "plant" || l.rope) return;
  const { tx, ty } = l.grip;
  s.cast(l.x - tx * 0.22, l.y - ty * 0.22 - 0.06, l.x + tx * 0.22, l.y + ty * 0.22 - 0.06, 0.34, 0.34, 0.62 * l.load);
}
