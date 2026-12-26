/** What holds a cloth across the shaft up, and what it does when it has been cut through: each half goes back to its own wall. */
import type * as THREE from "three";
import { clamp01 } from "../../../../shared/math.ts";
import { ARENA } from "../../../../sim/tuning.ts";
import { HEM, TOP } from "../draw/cutting.ts";

const W = ARENA.HALF_WIDTH;
/** Seconds it swings from the wall before the last peg gives. */
const HOLDS = 0.7;

/**
 * Where a place on a falling half is: `x` along the shaft and `v` down the cloth, as it was, `left` seconds
 * after the cut. The top edge swings down from the wall like a rope, and what is furthest out is the last to hear.
 */
export function fallen(x: number, v: number, side: -1 | 1, left: number, y: number, out: THREE.Vector3): void {
  const s = W - side * x;
  let [px, py] = [0, 0];
  let turn = 0;
  const parts = 8;
  for (let i = 0; i < parts; i++) {
    const t = Math.max(0, left - (1 - i / parts) * 0.05 * (s / W));
    turn = 1.45 * (1 - Math.exp(-6.5 * t) * Math.cos(8.5 * t)) + 0.35 * Math.exp(-3 * t) * Math.sin(12 * t - (i / parts) * 3);
    px += (Math.cos(turn) * s) / parts;
    py -= (Math.sin(turn) * s) / parts;
  }
  const deep = v * (TOP - HEM) * (1 - 0.45 * clamp01(left * 2));
  const gone = Math.max(0, left - HOLDS);
  out.set(
    side * (W - px) - side * deep * Math.sin(turn) * 0.45,
    y + TOP + py - deep * (0.35 + 0.65 * Math.max(0, Math.cos(turn))) - 30 * gone * gone,
    0.5 * Math.sin(s * 2.2 + left * 9) * clamp01(left * 4) + 0.3
  );
}
