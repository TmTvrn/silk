import { approach, clamp, damp, lerp } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { CASE } from "../../engine/shapeBatch.ts";
import { Frame } from "../../props/frame.ts";
import type { Watch } from "../watch.ts";

const at = new Frame();
const HIDE: Rgb = [0.3, 0.185, 0.11];
const SHELL: Rgb = [0.045, 0.06, 0.066];

/**
 * A gentleman with a hat and a suitcase, who took a room for one night and has
 * been trying to leave ever since. You see him once on every floor, and he is
 * always going the same way as you are.
 *
 * This is the man himself: how he stands, walks, and lifts his hat. What
 * happens to him is in the scenes.
 */
export class Traveller {
  /** Where his feet are. */
  x: number;
  y: number;
  /** Which way he faces, and how far round he has turned: -1 to 1. */
  dir: 1 | -1;
  size = 1.8;
  /** Whether he has his case with him. */
  luggage = true;
  /** How far his hat is off; how far down he crouches; a finger to his lips; hand over hand up something. All 0 to 1. */
  hat = 0;
  low = 0;
  hush = 0;
  climb = 0;
  /** His hat held to his front, for somebody; and off the ground, with nothing to put his feet on. */
  bare = 0;
  air = 0;
  /** On something, with his feet in front of him. */
  sits = false;
  /** How far he leans into it. */
  lean = 0;
  /** Tipped on to his back by somebody else, in radians. */
  laid = 0;
  /** Looks back over his shoulder, 0 to 1. */
  back = 0;
  /** The hand that has his case, and always has had: the one behind him when he set out. */
  readonly right: boolean;
  /** How far his head has got round to what is behind him, 0 to 1. */
  over = 0;
  /** How far round he is; how far he has come, how fast, and how far his case has swung. */
  turned: number;
  walked = 0;
  speed = 0;
  swing = 0;

  constructor(x: number, y: number, dir: 1 | -1) {
    this.x = x;
    this.y = y;
    this.dir = this.turned = dir;
    this.right = dir < 0;
  }

  /** Walks toward `x`, and says whether he is there. */
  walkTo(x: number, pace: number, dt: number): boolean {
    const d = x - this.x;
    if (Math.abs(d) < 0.05) {
      this.speed *= Math.exp(-12 * dt);
      return true;
    }
    this.dir = d > 0 ? 1 : -1;
    this.speed += (pace - this.speed) * damp(8, dt);
    const step = Math.min(Math.abs(d), this.speed * dt);
    this.x += this.dir * step;
    this.walked += step;
    return false;
  }

  /** Moves how he is holding himself toward something, at a pace he can be seen to do it. */
  hold(to: Partial<Record<"hat" | "low" | "hush" | "climb", number>>, dt: number): void {
    for (const part of ["hat", "low", "hush", "climb"] as const) this[part] += ((to[part] ?? 0) - this[part]) * damp(part === "hat" ? 8 : 5, dt);
  }

  /** Every frame, wherever he is: turning round, and the case swinging after him. */
  settle(dt: number, moving: boolean): void {
    if (!moving) this.speed *= Math.exp(-10 * dt);
    this.turned = approach(this.turned, this.dir, dt * 7);
    this.swing += (clamp(-this.speed * 0.16, -0.5, 0.5) - this.swing) * damp(6, dt);
    this.lean += (this.speed * 0.07 - this.lean) * damp(7, dt);
    this.over += (this.back - this.over) * damp(11, dt);
  }

  draw(s: ShapeBatch, w: Watch, alpha = 1): void {
    const { air, bare, climb, hat, hush, low, luggage, size: k, turned } = this;
    const face = this.back > 0.5 ? -turned : turned;
    const step = this.walked * 3.6;
    const bob = Math.abs(Math.sin(step)) * 0.07 * Math.min(1, this.speed);
    const shell = mix3(SHELL, w.ink, 0.35);
    const pale = mix3(w.silk, w.dusk, 0.45);
    at.set(this.x, this.y + bob * k, this.laid - turned * this.lean, k);
    s.shade(this.x, this.y + 0.75 * k, 1.05 * k, 0.32 * alpha);
    const hip = 0.52 - low * 0.2;
    const neck = lerp(1.2, 0.86, low);

    // Two pairs to walk with, one to carry with.
    for (let i = 0; i < 4; i++) {
      const o = i % 2 ? 1 : -1;
      const phase = step + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.9 : 0);
      const dangle = air * (Math.sin(w.time * 5 + i * 1.9) * 0.07 - turned * 0.16);
      const stride = dangle + Math.sin(phase) * 0.24 * Math.min(1, this.speed) + o * 0.13 - turned * (i > 1 ? 0.14 : -0.08);
      const lift = Math.max(0, Math.cos(phase)) * 0.13 * Math.min(1, this.speed);
      at.limb(s, o * 0.1, hip, stride * 0.6 + turned * 0.1, hip * 0.5 + lift, 0.05 * k, 0.045 * k, w.ink, 0.7, 0.2, 0, alpha);
      at.limb(s, stride * 0.6 + turned * 0.1, hip * 0.5 + lift, stride, 0.03 + lift, 0.045 * k, 0.034 * k, w.ink, 0.7, 0.2, 0, alpha);
    }
    if (luggage) {
      const hx = -turned * 0.42;
      const hy = 0.72 - low * 0.16;
      at.limb(s, -turned * 0.12, 0.96 - low * 0.2, hx, hy, 0.05 * k, 0.036 * k, w.ink, 0.7, 0.2, 0, alpha);
      drawCase(s, w, at.X(hx, hy), at.Y(hx, hy), k, this.swing * turned, alpha);
    }

    // A round back, a pale front, and a line down the middle where his coat does up.
    at.limb(s, 0, hip + 0.1, turned * 0.02, neck - 0.12, 0.37 * k, 0.29 * k, shell, 1, 0.7, 0, alpha);
    at.limb(s, turned * 0.17, hip + 0.06, turned * 0.17, neck - 0.16, 0.22 * k, 0.17 * k, pale, 0.5, 0.1, 0, alpha);
    at.line(s, turned * 0.24, hip - 0.1, turned * 0.24, neck - 0.05, 0.018 * k, 0.018 * k, w.ink, 0.8 * alpha);
    at.limb(s, -turned * 0.12, hip + 0.02, -turned * 0.11, neck - 0.14, 0.31 * k, 0.24 * k, shell, 1.1, 0.8, 0, alpha);

    const hu = turned * 0.1;
    const hv = neck + 0.13;
    at.ball(s, hu, hv, 0.205 * k, shell, 1, 0.5, 0, alpha);
    const blink = (w.time * 0.37 + this.x) % 1 < 0.03 ? 0.2 : 1;
    at.ball(s, hu + face * 0.1, hv + 0.03, 0.062 * k * blink, w.eye, 0, 0, 0.6 * alpha, alpha);
    at.ball(s, hu + face * 0.125, hv + 0.03, 0.03 * k * blink, w.ink, 0, 0.5, 0, alpha);
    // Whiskers, or something like them.
    for (const o of [0, 1]) at.line(s, hu + face * 0.14, hv - 0.06, hu + face * (0.32 + o * 0.03), hv - 0.12 - o * 0.09, 0.018 * k, 0.01 * k, w.ink, 0.9 * alpha);

    // His hat; and the hand that sees to it.
    const up = hat * 0.42;
    const tilt = lerp(hat * 0.5, 1.2, bare) * face;
    const bx = lerp(hu + face * hat * 0.18, turned * 0.4, bare);
    const by = lerp(hv + 0.15 + up, neck - 0.36, bare);
    const [c, n] = [Math.cos(tilt), Math.sin(tilt)];
    if (hat > 0.02 || hush > 0.02 || bare > 0.02) {
      const gx = hat > 0.02 || bare > 0.02 ? bx + face * 0.2 * (1 - bare) : hu + face * 0.2;
      const gy = hat > 0.02 || bare > 0.02 ? by : lerp(neck - 0.2, hv - 0.04, hush);
      at.limb(s, face * 0.12, neck - 0.2, face * 0.44, (gy + neck) / 2 - 0.14, 0.05 * k, 0.042 * k, w.ink, 0.8, 0.2, 0, alpha);
      at.limb(s, face * 0.44, (gy + neck) / 2 - 0.14, gx, gy, 0.042 * k, 0.03 * k, w.ink, 0.8, 0.2, 0, alpha);
    }
    if (climb > 0.02) {
      for (const o of [-1, 1]) {
        const grip = 0.5 + 0.22 * Math.sin(this.y * 5 + (o > 0 ? Math.PI : 0));
        at.limb(s, o * 0.16, neck - 0.2, o * 0.34 * climb, neck + 0.12, 0.05 * k, 0.042 * k, w.ink, 0.8, 0.2, 0, alpha);
        at.limb(s, o * 0.34 * climb, neck + 0.12, 0, neck + 0.1 + grip * climb, 0.042 * k, 0.03 * k, w.ink, 0.8, 0.2, 0, alpha);
      }
    }
    for (const o of [-1, 1]) at.line(s, hu + o * 0.05, hv + 0.17, hu + o * 0.05 + face * 0.18, hv + 0.42 + hat * 0.1 + o * 0.03, 0.02 * k, 0.01 * k, w.ink, 0.9 * alpha);
    drawHat(s, w, at.X(bx, by), at.Y(bx, by), k, c, n, alpha);
  }
}

/** A bowler. (c, n) is how far over it is. */
export function drawHat(s: ShapeBatch, w: Watch, x: number, y: number, k: number, c = 1, n = 0, alpha = 1): void {
  const X = (u: number, v: number): number => x + (u * c - v * n) * k;
  const Y = (u: number, v: number): number => y + (u * n + v * c) * k;
  s.limb(X(-0.07, 0.1), Y(-0.07, 0.1), X(0.07, 0.1), Y(0.07, 0.1), 0.15 * k, 0.15 * k, w.ink, 1.3, 0.5, 0, alpha);
  s.limb(X(-0.27, 0.02), Y(-0.27, 0.02), X(0.27, 0.02), Y(0.27, 0.02), 0.036 * k, 0.036 * k, w.ink, 1.3, 0.4, 0, alpha);
  s.line(X(-0.19, 0.075), Y(-0.19, 0.075), X(0.19, 0.075), Y(0.19, 0.075), 0.022 * k, 0.022 * k, w.silk, 0.55 * alpha);
}

/** A small suitcase, by its handle, with a label from somewhere else on it. */
export function drawCase(s: ShapeBatch, w: Watch, x: number, y: number, k: number, angle: number, alpha = 1): void {
  const [c, n] = [Math.cos(angle) * k, Math.sin(angle) * k];
  const X = (u: number, v: number): number => x + u * c - v * n;
  const Y = (u: number, v: number): number => y + u * n + v * c;
  s.cutout(CASE, X(0, -0.26), Y(0, -0.26), 0.39 * k, 0, angle, HIDE, alpha, 0.35);
  s.line(X(-0.05, -0.38), Y(-0.05, -0.38), X(0.07, -0.36), Y(0.07, -0.36), 0.045 * k, 0.045 * k, w.silk, 0.6 * alpha);
}
