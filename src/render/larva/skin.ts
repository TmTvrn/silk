/** The body itself: eight soft segments in the light, a crease between each two, and a small horn at the end of it all. */
import { damp, distance, ease } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { INK } from "../palette.ts";
import type { Pose } from "./anatomy.ts";
import { OPENS, SEGMENTS, aside, radiusAt } from "./anatomy.ts";

/** What the light and the hour have made of it. */
export interface Complexion {
  /** How much of the line's pull is in it, 0 to 1. */
  charge: number;
  strain: number;
  /** Just hurt, 1 and fading. */
  pain: number;
  /** How far it can be seen through. */
  clear: number;
  /** How far through a moult; 1 is not moulting. */
  shed: number;
  /** Spared for now, and showing it, 0 to 1. */
  faint: number;
}

const EMBER: Rgb = [1, 0.7, 0.4];
const SHED: Rgb = [0.46, 0.39, 0.33];

/** Colour of one segment: palest at the face, and dusk by the tail. */
export function tintAt(pose: Pose, i: number, c: Complexion): Rgb {
  const { tint, dusk } = pose.skin;
  let colour = mix3(tint, dusk, (i / (SEGMENTS - 1)) ** 1.5 * 0.36);
  colour = mix3(colour, EMBER, c.charge * (0.34 - 0.2 * c.clear));
  if (c.shed < OPENS) colour = mix3(colour, SHED, 0.72 * ease(c.shed / OPENS));
  if (pose.dark > 0) colour = mix3(colour, INK, ease(pose.dark * 1.3));
  // The stripe of a grown one.
  return pose.instar >= 2 && i > 0 && i % 2 === 0 ? mix3(colour, dusk, 0.3) : colour;
}

export function drawSkin(s: ShapeBatch, pose: Pose, c: Complexion, t: number): void {
  const { segments, instar, dark } = pose;
  /** Fresh out of a skin: damp, and a little too big for yourself. */
  const wet = c.shed < 1 && c.shed > OPENS ? 1 - c.shed * 0.6 : 0;
  const light = (0.1 + c.charge * 0.2 + c.pain * 0.35 + c.clear * (0.06 + c.strain * 0.5)) * (1 - dark * 0.95);
  for (let i = SEGMENTS - 1; i >= 0; i--) {
    const a = segments[i] as Point;
    const b = segments[Math.min(SEGMENTS - 1, i + 1)] as Point;
    // Breath goes down it.
    const r = radiusAt(pose, i) * (1 + Math.sin(t * 2.7 - i * 0.75) * 0.028) * swellOf(c, t);
    if (i === 0) s.shade(a.x, a.y, r * 1.28, 0.42 * (1 - dark), pose.skin.dusk);
    const x = i ? a.x + (b.x - a.x) * 0.32 : a.x;
    const y = i ? a.y + (b.y - a.y) * 0.32 : a.y;
    s.limb(a.x, a.y, x, y, r, r * 0.96, tintAt(pose, i, c), 0.45 + c.clear * 0.6, 0.05 + wet * 1.1 + c.clear * 0.45, light * (1 - i * 0.05), (1 - c.clear * 0.5) * c.faint);
  }
  if (instar < 3) drawCreases(s, pose, (0.26 - 0.06 * c.clear) * (1 - dark));
}

export function swellOf({ shed }: Complexion, t: number): number {
  if (shed >= 1) return 1;
  if (shed < OPENS) return 1 + 0.12 * ease(shed / OPENS);
  return 1 + 0.16 * Math.sin(ease((shed - OPENS) / 0.3) * Math.PI) + 0.07 * Math.sin(ease((shed - 0.78) / 0.2) * Math.PI) + 0.02 * Math.sin(t * 9) * (1 - shed);
}

/** Bowed a little toward the tail, so you can see it is round. */
function drawCreases(s: ShapeBatch, pose: Pose, strength: number): void {
  const { segments, across, skin } = pose;
  for (let i = 2; i < SEGMENTS - 1; i++) {
    const a = segments[i] as Point;
    const p = segments[i - 1] as Point;
    const nx = across[i * 2] as number;
    const ny = across[i * 2 + 1] as number;
    const r = radiusAt(pose, i) * 0.8;
    const d = distance(a.x - p.x, a.y - p.y) || 1;
    const bow = 0.055;
    // The middle of the bow is toward you, whichever way round it is.
    const x = (a.x + p.x) / 2;
    const y = (a.y + p.y) / 2;
    const mx = x + ((a.x - p.x) / d) * bow;
    const my = y + ((a.y - p.y) / d) * bow;
    s.line(mx, my, x - nx * r, y - ny * r, 0.024, 0.012, skin.dusk, strength, 0, 0.5);
    s.line(mx, my, x + nx * r, y + ny * r, 0.024, 0.012, skin.dusk, strength, 0, 0.5);
  }
}

/** What every silkworm has at the end of its back, for no reason anybody knows. It is always the last to hear. */
export class Horn {
  /** Which way it points, near enough a unit long. */
  dx = 0;
  dy = -1;

  update(pose: Pose, dt: number): void {
    const a = pose.segments[SEGMENTS - 2] as Point;
    const b = pose.segments[SEGMENTS - 1] as Point;
    const d = distance(b.x - a.x, b.y - a.y) || 1;
    const back = aside(pose, Math.PI);
    const i = (SEGMENTS - 1) * 2;
    const k = damp(11, dt);
    this.dx += (((b.x - a.x) / d) * 0.72 + (pose.across[i] as number) * back * 0.9 - this.dx) * k;
    this.dy += (((b.y - a.y) / d) * 0.72 + (pose.across[i + 1] as number) * back * 0.9 - this.dy) * k;
  }

  draw(s: ShapeBatch, pose: Pose, c: Complexion): void {
    const b = pose.segments[SEGMENTS - 1] as Point;
    const r = radiusAt(pose, SEGMENTS - 1);
    const d = distance(this.dx, this.dy) || 1;
    const ux = this.dx / d;
    const uy = this.dy / d;
    const l = r + 0.13 + 0.05 * pose.instar;
    const x = b.x + ux * r * 0.6;
    const y = b.y + uy * r * 0.6;
    s.limb(x, y, b.x + ux * l, b.y + uy * l + 0.02, 0.085, 0.024, mix3(tintAt(pose, SEGMENTS - 1, c), pose.skin.dusk, 0.6), 0.6, 0.2, 0.04, c.faint);
  }
}
