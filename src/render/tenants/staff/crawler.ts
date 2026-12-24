import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Frame } from "../../props/frame.ts";
import type { Watch } from "../watch.ts";

/** One of the staff seen from above, flat to the wall. */
export interface Crawl {
  x: number;
  y: number;
  /** Which way it is going, 0 up the wall and turning left. */
  heading: number;
  /** Across, from knee to knee, about two and a half times this. */
  size: number;
  /** How far it has walked, in its own lengths. Its feet are where they are because of this. */
  walked: number;
  /** Drawn in under itself, 0 to 1: frightened, or asleep. */
  tuck: number;
  /** Lifts its front feet, 0 to 1. */
  paws: number;
  /** What the lifted feet are doing. */
  beat: number;
  /** How much of it has come out of the dark, 0 to 1. */
  seen?: number;
  /** The height it stands on, for one that goes upright. */
  ground?: number;
  /** Has its back to you, and stands looking at something else. */
  away?: boolean;
  /** Where its hands are, if it has something in mind for them. */
  hands?: "up" | "out" | undefined;
}

/** Where each foot is happiest, from the front pair back, along and across; and which of them step together. */
const ALONG = [0.86, 0.4, -0.22, -0.82] as const;
const ACROSS = [0.5, 0.92, 0.98, 0.62] as const;
const TURN = [0, 0.5, 0.12, 0.62] as const;
/** The part of each step a foot is down for, and how far the body goes in one. */
const DOWN = 0.64;
const STEP = 0.84;

const at = new Frame();

/** Where a foot is: how far out and how far along; how far into its stride, and how high off the wall. */
interface Footfall {
  u: number;
  v: number;
  reach: number;
  lift: number;
}
const foot: Footfall = { u: 0, v: 0, reach: 0, lift: 0 };

/** The `p`th foot from the front, on side `o`. The answer is only good until the next question. */
export function footfall(c: Crawl, p: number, o: number): Footfall {
  // A foot that is down stays where it was put while the rest goes by; then it is picked up and thrown forward.
  const u = (c.walked / STEP + (TURN[p] as number) + (o > 0 ? 0.5 : 0)) % 1;
  const swing = u < DOWN ? 0 : (u - DOWN) / (1 - DOWN);
  foot.lift = Math.sin(swing * Math.PI);
  foot.reach = STEP * DOWN * (u < DOWN ? 0.5 - u / DOWN : swing * swing * (3 - 2 * swing) - 0.5);
  foot.v = ((ALONG[p] as number) + foot.reach) * (1 - 0.5 * c.tuck);
  foot.u = (ACROSS[p] as number) * (1 - 0.52 * c.tuck) * (1 - 0.1 * foot.lift);
  if (p === 0 && c.paws > 0) {
    foot.v += (0.98 + Math.sin(c.beat + o * 1.4) * 0.14 - foot.v) * c.paws;
    foot.u += (0.2 - foot.u) * c.paws;
  }
  return foot;
}

/** The dark it sits in, against the wall. */
export function shadeCrawler(s: ShapeBatch, w: Watch, c: Crawl): void {
  const k = c.size * (c.seen ?? 1);
  if (k > 0.03 && w.shows(c.x, c.y, 1.4 * k)) s.shade(c.x, c.y, 0.95 * k, 0.3);
}

export function drawCrawler(s: ShapeBatch, w: Watch, c: Crawl, shell: Rgb = w.ink, alpha = 1): void {
  const k = c.size;
  if (k < 0.03 || !w.shows(c.x, c.y, 1.4 * k)) return;
  at.set(c.x, c.y, c.heading, k);
  s.shade(c.x, c.y, 0.95 * k, 0.3 * alpha);
  for (let i = 0; i < 8; i++) {
    const o = i < 4 ? -1 : 1;
    const p = i & 3;
    const { u: fu, v: fv } = footfall(c, p, o);
    const hip = 0.2 - p * 0.1;
    const ku = 0.2 + fu * 0.56;
    const kv = hip + (fv - hip) * 0.42 + (p < 2 ? 0.13 : -0.05);
    at.limb(s, o * 0.12, hip, o * ku, kv, 0.075 * k, 0.055 * k, shell, 0.95, 0.15, 0, alpha);
    at.limb(s, o * ku, kv, o * fu, fv, 0.052 * k, 0.014 * k, shell, 0.95, 0.15, 0, alpha);
  }
  at.limb(s, 0, -0.26, 0, -0.52, 0.31 * k, 0.27 * k, shell, 1.1, 0.6, 0, alpha);
  at.ball(s, 0, 0.08, 0.215 * k, shell, 1.05, 0.5, 0, alpha);
  if (k > 0.3) for (let o = -1; o < 2; o += 2) at.ball(s, o * 0.075, 0.23, 0.035 * k, w.eye, 0, 0, 0.5 * alpha, alpha);
}
