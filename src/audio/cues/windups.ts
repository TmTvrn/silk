import type { Attack } from "../../sim/types.ts";
import type { Sounds } from "../sounds/sounds.ts";

/** Four attacks, four unmistakable sounds, each peaking as it lands. */
export function soundWindup(s: Sounds, attack: Attack, dur: number): void {
  WINDUPS[attack](s, dur);
}

const WINDUPS: Readonly<Record<Attack, (s: Sounds, dur: number) => void>> = {
  spit(s, dur) {
    s.hiss("bandpass", 500, 5200, 5, 0.06, 0.34, { attack: dur, wet: 0.3 });
    s.clip("hiss", 0.28, { rate: 1.25, wet: 0.3, dur });
  },
  drop(s, dur) {
    let t = 0;
    let gap = 0.13;
    while (t < dur - 0.03) {
      s.hiss("bandpass", 2100 + Math.random() * 900, 1500, 7, 0.035, 0.5, { attack: 0.002, after: t, wet: 0.25 });
      t += gap;
      gap = Math.max(0.034, gap * 0.88);
    }
    s.tone("sine", 46, 82, dur, 0.34, { wet: 0.1 });
    // The same rise where a small speaker can follow it.
    s.hiss("bandpass", 900, 2600, 6, 0.08, 0.5, { attack: dur, wet: 0.2 });
  },
  yank(s, dur) {
    s.tone("sawtooth", 58, 116, dur * 1.05, 0.1, { wet: 0.6 });
    for (let i = 0; i < 7; i++) {
      const after = (i / 7) * dur;
      s.hiss("bandpass", 420 + i * 90, 300, 9, 0.09, 0.42, { attack: 0.003, after, wet: 0.35 });
      // Rope creaking as it takes the weight: high enough to be heard on a phone.
      s.hiss("bandpass", 1250 + i * 170, 1000, 3, 0.13, 1.1, { attack: 0.004, after, wet: 0.25 });
    }
  },
  slack(s, dur) {
    // Armful after armful, soft, and each a little higher than the last.
    for (let i = 0; i < 5; i++) s.hiss("bandpass", 700 + i * 260, 1500 + i * 300, 2.2, 0.16, 0.6, { attack: 0.07, after: (i / 5) * dur, wet: 0.3, pan: i % 2 ? 0.4 : -0.4 });
  },
  // The waltz has its own three notes, and they come one at a time (weaver.ts).
  waltz: () => undefined,
  embrace(s, dur) {
    // Eight knives stropped in a ring, slowing down; and then a held breath.
    let t = 0;
    let gap = 0.07;
    for (let i = 0; t < dur * 0.68; i++) {
      s.hiss("bandpass", 2600 + (i % 4) * 420, 2000, 8, 0.05, 0.6, { attack: 0.002, after: t, wet: 0.3, pan: Math.cos(i * 1.57) * 0.8 });
      t += gap;
      gap *= 1.16;
    }
    s.tone("sawtooth", 92, 61, dur, 0.09, { wet: 0.6 });
    s.hiss("bandpass", 1500, 5200, 6, 0.06, 0.8, { attack: dur * 0.3, after: dur * 0.7, wet: 0.2 });
  },
  weave(s, dur) {
    // Thread off a spool, faster and faster, one wall to the other.
    for (let i = 0; i < 9; i++) {
      const t = dur * (1 - Math.pow(1 - i / 9, 1.5));
      s.pluck([0, 1, 3, 1, 5, 3, 7, 6, 8][i] as number, 0.3, 2400 + i * 300, { wet: 0.3, after: t });
      s.hiss("highpass", 3400, 5200, 1, 0.05, 0.12, { attack: 0.01, after: t, pan: i / 4.5 - 1 });
    }
  }
};
