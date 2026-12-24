/**
 * What the line says as it fills: a note caught at each step, so that with your
 * eyes shut you know how hard you would hit, and creaks that come faster as the
 * silk gets near to parting.
 */
import { LINE, SLIME } from "../../sim/tuning.ts";
import type { Charge } from "../../sim/larva/charge.ts";
import type { Larva } from "../../sim/types.ts";
import { hz } from "../pitch.ts";
import type { Sounds } from "./sounds.ts";

/** D, the A over it, and the D over that bending where no grip should take it. Above her voice and under shrill. */
export function catchNote(s: Sounds, step: Exclude<Charge, 0>): void {
  const semi = [24, 31, 36][step - 1] as number;
  const to = hz(semi + (step === 3 ? 1 : 0));
  s.pluck(semi, 0.5, 1700, { wet: 0.2 });
  // The body of the note: a small speaker has this even over the band.
  s.tone("triangle", hz(semi), to, step === 3 ? 0.3 : 0.22, step === 1 ? 0.65 : 0.5, { wet: 0.2 });
  // The catch itself: a tooth going over.
  s.hiss("bandpass", 2200, 1600, 3, 0.018, 0.45, { attack: 0.001, wet: 0.05 });
  if (step === 3) s.tone("sawtooth", hz(semi - 12), hz(semi - 11), 0.28, 0.1, { wet: 0.2 });
}

/** One fibre giving. `k` is how near it is to the last. */
export function creak(s: Sounds, k: number): void {
  const f = 750 + k * 800 + Math.random() * 250;
  s.hiss("bandpass", f, f * 0.7, 14, 0.035, 0.7 + k * 0.5, { attack: 0.001, wet: 0.1 });
  s.tone("square", f * 0.24, f * 0.17, 0.03, 0.07 + k * 0.05, { wet: 0.1 });
}

export class LineCreaks {
  private readonly s: Sounds;
  private next = 0;

  constructor(s: Sounds) {
    this.s = s;
  }

  update(l: Larva, heard: boolean, now: number): void {
    if (!heard || l.state !== "cling") return;
    const k = Math.min(1, Math.max(l.strainTime / LINE.GRIP_TIME, l.overfill / SLIME.MAX_OVERFILL));
    if (k <= 0.04 || now < this.next) return;
    creak(this.s, k);
    this.next = now + 0.3 - 0.24 * k;
  }
}
