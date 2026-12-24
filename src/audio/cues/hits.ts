/** What your going into her did: nothing, one stitch, two and a crack, or the lot. */
import type { Sounds } from "../sounds/sounds.ts";

/** A stitch of hers popping: a tick, and the pip of thread drawn out. */
function stitch(s: Sounds, semiUp: number, after: number): void {
  const k = Math.pow(2, semiUp / 12);
  s.hiss("highpass", 3200, 2400, 1, 0.02, 0.7, { attack: 0.001, after, wet: 0.2 });
  s.tone("sine", 1175 * k, 390 * k, 0.07, 0.6, { after, wet: 0.3 });
}

const HITS: readonly ((s: Sounds) => void)[] = [
  // A felt bump, and you come off her like a rubber ball.
  (s) => {
    s.hiss("lowpass", 700, 220, 0.7, 0.07, 0.55, { attack: 0.002, wet: 0.15 });
    s.tone("sine", 190, 96, 0.08, 0.6, { wet: 0.1 });
    s.boing(0.4, { after: 0.05 });
  },
  (s) => {
    s.tone("sine", 170, 60, 0.2, 0.75, { wet: 0.25 });
    stitch(s, 0, 0);
    s.clip("hit", 0.3, { rate: 1.3 });
  },
  (s) => {
    s.tone("sine", 160, 45, 0.3, 0.9, { wet: 0.3 });
    stitch(s, 0, 0);
    stitch(s, 5, 0.085);
    s.clip("snap", 0.55, { rate: 1.05, wet: 0.3 });
    s.hiss("bandpass", 2400, 900, 2, 0.09, 0.8, { attack: 0.001, after: 0.11, wet: 0.35 });
    s.clip("hit", 0.4, { rate: 1.05 });
  },
  (s) => {
    s.tone("sine", 130, 30, 0.75, 1.1, { wet: 0.5 });
    s.tone("triangle", 260, 62, 0.45, 0.5, { wet: 0.4 });
    s.hiss("lowpass", 5200, 180, 0.8, 0.42, 0.8, { attack: 0.001, wet: 0.5 });
    [0, 3, 7, 12].forEach((n, i) => stitch(s, n, i * 0.055));
    s.clip("snap", 0.7, { rate: 0.75, wet: 0.4 });
    s.clip("hit", 0.55, { rate: 0.9 });
    s.ring("bell", -5, 0.4, { after: 0.02, wet: 0.7 });
    s.clip("shriek", 0.3, { rate: 1.1, wet: 0.4, dur: 1.6 });
  }
];

export function soundHit(s: Sounds, damage: number): void {
  HITS[Math.min(3, Math.max(0, Math.round(damage)))]?.(s);
}
