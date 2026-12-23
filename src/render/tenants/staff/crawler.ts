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
}

/** Where each foot is happiest, from the front pair back, along and across; and which of them step together. */
const ALONG = [0.86, 0.4, -0.22, -0.82] as const;
const ACROSS = [0.5, 0.92, 0.98, 0.62] as const;
const TURN = [0, 0.5, 0.12, 0.62] as const;
/** The part of each step a foot is down for, and how far the body goes in one. */
const DOWN = 0.64;
const STEP = 0.84;

const at = new Frame();

export function drawCrawler(s: ShapeBatch, w: Watch, c: Crawl, shell: Rgb = w.ink, alpha = 1): void {
  const k = c.size;
  if (k < 0.03 || !w.shows(c.x, c.y, 1.4 * k)) return;
  at.set(c.x, c.y, c.heading, k);
  s.shade(c.x, c.y, 0.95 * k, 0.3 * alpha);
  for (let i = 0; i < 8; i++) {
    const o = i < 4 ? -1 : 1;
    const p = i & 3;
    const along = ALONG[p] as number;
    const across = ACROSS[p] as number;
    // A foot that is down stays where it was put while the rest goes by; then it is picked up and thrown forward.
    const u = (c.walked / STEP + (TURN[p] as number) + (o > 0 ? 0.5 : 0)) % 1;
    const swing = u < DOWN ? 0 : (u - DOWN) / (1 - DOWN);
    const reach = STEP * DOWN * (u < DOWN ? 0.5 - u / DOWN : swing * swing * (3 - 2 * swing) - 0.5);
    let fv = (along + reach) * (1 - 0.5 * c.tuck);
    let fu = across * (1 - 0.52 * c.tuck) * (1 - 0.1 * Math.sin(swing * Math.PI));
    if (p === 0 && c.paws > 0) {
      fv += (0.98 + Math.sin(c.beat + o * 1.4) * 0.14 - fv) * c.paws;
      fu += (0.2 - fu) * c.paws;
    }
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
