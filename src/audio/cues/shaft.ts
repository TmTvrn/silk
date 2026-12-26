/** The building, and everyone else in it. */
import { TUNE_NOTES } from "../music/tune.ts";
import type { Cues } from "./cues.ts";

/** Where the lift bell is struck, floor by floor: up the scale she sings in. */
const BELL = [12, 14, 15, 17, 19, 5, 20, 22, 24] as const;

export const SHAFT_CUES: Cues = {
  floor(e, band, sim) {
    const { s } = band;
    band.broken = 1 - sim.legsLeft / 8;
    // Nobody has sent the lift down here for years. You came another way.
    if (sim.plan.last === "truce") return;
    // The lift is here. One step higher each time.
    const n = BELL[e.floor] ?? 12;
    s.ring("bell", n, 0.62, { after: 0.25, wet: 1 });
    s.ring("bell", n - 5, 0.34, { after: 0.72, wet: 1 });
    s.tone("sine", 70, 44, 0.5, 0.5, { wet: 0.6 });
    s.hiss("bandpass", 260, 420, 2, 0.5, 0.3, { attack: 0.25, after: 0.05, wet: 0.5 });
  },
  climb(_e, { s }) {
    s.pluck(0, 0.5, 1800, { wet: 0.6 });
    s.pluck(7, 0.5, 2200, { wet: 0.6, after: 0.13 });
    s.hiss("bandpass", 240, 520, 3, 0.4, 0.3, { attack: 0.15, wet: 0.5 });
  },
  lift(e, { s }) {
    if (e.on) {
      s.ring("bell", 5, 0.5, { wet: 1 });
      s.tone("sawtooth", 34, 62, 1.6, 0.2, { after: 0.1, wet: 0.5 });
      s.hiss("lowpass", 300, 900, 2, 0.9, 0.6, { attack: 0.3, after: 0.05, wet: 0.6 });
    } else {
      s.tone("sawtooth", 70, 26, 1.3, 0.22, { wet: 0.6 });
      s.hiss("bandpass", 2600, 500, 8, 0.8, 0.22, { attack: 0.05, wet: 0.6 });
      s.tone("sine", 70, 34, 0.5, 0.7, { after: 1.1, wet: 0.7 });
    }
  },
  freed(_e, band) {
    const { s } = band;
    // Each takes the next note of her tune up with them.
    const n = TUNE_NOTES[band.freed++ % TUNE_NOTES.length] as number;
    s.clip("snap", 0.3, { rate: 1.7, wet: 0.3 });
    s.hiss("bandpass", 1200, 4200, 1, 0.5, 0.2, { attack: 0.05, wet: 0.6 });
    [12, 24, 31, 36].forEach((o, i) => s.ring("box", n + o, 0.34 - i * 0.05, { after: i * 0.09, wet: 1 }));
  },
  cut(_e, { s }, sim) {
    s.pluck(15 + ((sim.stats.cuts * 2) % 5), 0.4, 7000);
    s.clip("pop", 0.24, { rate: 1.35 });
  },
  burst(e, { s }) {
    s.clip("pop", e.fed ? 0.75 : 0.35, { rate: e.fed ? 0.9 : 1.1, wet: 0.3 });
    s.hiss("lowpass", 2600, 300, 0.8, 0.14, e.fed ? 0.4 : 0.2, { attack: 0.001, wet: 0.3 });
    if (!e.fed) return;
    // However softly you got there, a lantern going is a treat: its light runs out up the scale.
    [24, 31, 36, 39, 43].forEach((n, i) => s.ring("box", n, 0.34 - i * 0.04, { after: 0.03 + i * 0.045, wet: 0.8 }));
    s.tone("sine", 300, 900, 0.09, 0.4, { wet: 0.3 });
  },
  shuttle(e, { s }) {
    // It comes from the side it is not going to.
    const from = -e.dir * 0.85;
    if (!e.off) {
      // A wire hauled tight, and two hard taps on it: nothing else in the house sounds like this.
      s.tone("sawtooth", 370, 988, 0.22, 0.45, { wet: 0.25, pan: from });
      s.tone("sine", 740, 1976, 0.22, 0.4, { wet: 0.25, pan: from });
      for (const after of [0.24, 0.38]) {
        s.tone("square", 988, 932, 0.07, 0.42, { after, wet: 0.2, pan: from });
        s.hiss("bandpass", 3000, 2600, 5, 0.02, 1.4, { attack: 0.001, after, wet: 0.2, pan: from });
      }
      return;
    }
    // Let go: the wire kicks. The rush after it goes with it (sounds/shuttle.ts).
    s.pluck(-5, 0.3, 3000, { wet: 0.3 });
    s.hiss("bandpass", 700, 2600, 2, 0.14, 0.6, { attack: 0.01, wet: 0.2, pan: from });
  },
  shed(_e, { s }) {
    for (let i = 0; i < 4; i++) s.hiss("bandpass", 2600 - i * 300, 1500, 8, 0.03, 0.34, { attack: 0.002, after: i * 0.055, wet: 0.3 });
  },
  tear(_e, { s }) {
    s.clip("snap", 0.7, { rate: 1.25, wet: 0.3 });
    s.hiss("highpass", 5200, 1300, 1, 0.24, 0.45, { wet: 0.4 });
    s.pluck(1, 0.5, 5000, { wet: 0.6 });
  },
  crush(_e, { s }) {
    s.tone("sine", 96, 34, 0.35, 0.7, { wet: 0.5 });
    s.clip("snap", 0.6, { rate: 0.6, wet: 0.4 });
    for (let i = 0; i < 5; i++) s.hiss("bandpass", 900 + Math.random() * 1900, 600, 6, 0.05, 0.4, { attack: 0.002, after: i * 0.045, wet: 0.4, pan: Math.random() - 0.5 });
  }
};
