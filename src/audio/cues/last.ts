/** What nobody has heard in this house before: her line going, the way down, and the three times she does not fight you. */
import type { Sounds } from "../sounds/sounds.ts";
import type { Cues } from "./cues.ts";

/** A bow across a rope as thick as you are. It speaks higher the less of it there is to bow. */
const BOWED = [12, 8, 5, 0] as const;

/** Fibres letting go, one after another. */
function part(s: Sounds, n: number, gap: number, after = 0): void {
  for (let i = 0; i < n; i++) s.hiss("bandpass", 1600 + i * 330, 900, 9, 0.03, 0.7, { attack: 0.001, after: after + i * gap, wet: 0.3 });
}

export const LAST_CUES: Cues = {
  above(_e, { s }) {
    // The whole weight of her comes on to one rope.
    s.tone("sine", 92, 44, 0.9, 0.7, { wet: 0.6 });
    for (let i = 0; i < 5; i++) s.hiss("bandpass", 520 + i * 60, 330, 12, 0.14, 0.7, { attack: 0.02, after: 0.12 + i * 0.17, wet: 0.5 });
    s.pluck(-17, 0.8, 900, { after: 0.05, wet: 0.8 });
  },
  twang(_e, { s }) {
    // Like something a very tall man would play in the pit.
    s.pluck(-17, 1.2, 1300, { wet: 0.6 });
    s.pluck(-16.8, 0.8, 900, { after: 0.012, wet: 0.6 });
    s.boing(0.22, { after: 0.02, wet: 0.4 });
  },
  saw(e, { s }) {
    const semi = BOWED[Math.min(3, e.left)] ?? 0;
    for (let i = 0; i < 3; i++) s.hiss("bandpass", 700 + 260 * i, 1500 + 420 * i, 5, 0.07, 0.8, { attack: 0.02, after: i * 0.045, wet: 0.3 });
    s.bowed(semi, 0.34, 0.2, 2600, 0.02, 0.5);
    s.bowed(semi + 1, 0.2, 0.09, 3400, 0.02, 0.5);
    s.clip("snap", 0.7, { rate: 1.05 - e.left * 0.1, wet: 0.4 });
    part(s, 3 + (3 - Math.min(3, e.left)) * 2, 0.05, 0.1);
    if (e.left === 1) s.bowed(13, 2.2, 0.05, 3200, 0.8, 1);
    if (e.left > 0) return;
    // The one that was holding everything.
    s.tone("sine", 180, 24, 1.3, 1.1, { wet: 0.7 });
    s.hiss("highpass", 5200, 900, 0.8, 0.5, 0.6, { attack: 0.001, wet: 0.6 });
    s.pluck(-12, 1.2, 5200, { after: 0.02, wet: 1 });
  },
  mended(_e, { s }) {
    // Four neat stitches and a knot. She is good at this.
    [0, 3, 7, 10].forEach((n, i) => s.pluck(n, 0.42, 2400, { after: i * 0.085, wet: 0.35 }));
    s.ring("box", 24, 0.22, { after: 0.4, wet: 0.7 });
    s.hiss("bandpass", 900, 2200, 3, 0.1, 0.4, { attack: 0.04, after: 0.33, wet: 0.3 });
  },
  falling(_e, { s }) {
    s.hiss("bandpass", 240, 2600, 0.9, 1.4, 0.6, { attack: 1.1, wet: 0.5 });
    s.tone("sine", 110, 38, 1.8, 0.5, { wet: 0.7 });
  },
  landed(_e, band) {
    const { s } = band;
    // Into every sheet that was ever thrown down the chute. And then not a thing.
    s.tone("sine", 120, 24, 0.9, 1.2, { wet: 0.25 });
    s.hiss("lowpass", 1200, 70, 0.7, 0.55, 1.1, { attack: 0.003, wet: 0.2 });
    s.hiss("bandpass", 320, 180, 1, 0.9, 0.35, { attack: 0.12, after: 0.12, wet: 0.2 });
    band.music.rest(4.2);
    // One drop, a long way off, to show how quiet it is.
    s.ring("box", 31, 0.1, { after: 3, wet: 1.6, pan: 0.6 });
  },

  notch(e, { s }) {
    // A tooth of the ratchet, as big as she is.
    const low = 5 - e.left;
    s.ring("bell", -10 - low, 0.75, { wet: 0.8 });
    s.tone("square", 150 - low * 12, 62, 0.12, 0.35, { wet: 0.5 });
    s.tone("sine", 104 - low * 8, 34, 0.7, 1, { wet: 0.5 });
    for (let i = 0; i < 3; i++) s.hiss("bandpass", 2100 - i * 420, 800, 10, 0.05, 0.9, { attack: 0.001, after: i * 0.06, wet: 0.5 });
    // And her, under it: not a word, only the breath going out.
    s.hiss("bandpass", 520, 260, 2.4, 0.6, 0.45, { attack: 0.08, after: 0.16, wet: 0.4 });
  },

  tips(e, { s }) {
    // A foot, squeaking down a wet wall; and then iron, a good way off its balance.
    const pan = e.side * 0.6;
    s.hiss("bandpass", 2600, 900, 14, 0.32, 0.8, { attack: 0.01, wet: 0.4, pan });
    s.tone("sine", 96, 40, 0.8, 0.9, { after: 0.12, wet: 0.5, pan });
    s.bowed(-13, 1.1, 0.12, 500, 0.15, 0.8);
    s.ring("bell", -15, 0.4, { after: 0.2, wet: 0.9, pan });
  },
  righted(e, { s }) {
    // Up on to its tooth again. If you were quick there is another one after it.
    s.hiss("bandpass", 1400, 2300, 9, 0.05, 0.7, { attack: 0.001, wet: 0.4 });
    for (const [i, n] of (e.higher ? [0, 7, 12] : [0, 7]).entries()) {
      s.pluck(n - 5, 0.6, 1800, { after: i * 0.11, wet: 0.6 });
      s.ring("celeste", n + 12, 0.22, { after: 0.04 + i * 0.11, wet: 0.9 });
    }
  },

  loom(e, { s }) {
    if (e.long) {
      // The whole frame comes down, and the floor hears it.
      s.tone("sine", 128, 38, 0.42, 1.1, { wet: 0.4 });
      s.tone("triangle", 210, 84, 0.16, 0.6, { wet: 0.4 });
      s.hiss("lowpass", 900, 180, 1, 0.16, 0.9, { attack: 0.001, wet: 0.4 });
      s.ring("bell", -7, 0.16, { after: 0.02, wet: 0.7 });
    } else {
      s.tone("triangle", 330, 170, 0.1, 0.75, { wet: 0.3 });
      s.hiss("bandpass", 1150, 700, 3, 0.06, 0.9, { attack: 0.001, wet: 0.3 });
    }
    // Its wire: the same thing that has meant a shuttle since the second floor, but thinner.
    s.tone("sawtooth", 370, 988, 0.2, 0.2, { after: 0.3, wet: 0.25 });
    for (const after of [0.54, 0.7]) s.tone("square", 988, 932, 0.05, 0.22, { after, wet: 0.2 });
  },
  dropsOne(_e, { s }) {
    // A row of knots running out, and somebody very small going down with it.
    [24, 22, 19, 17, 15, 12, 10, 7].forEach((n, i) => s.ring("box", n, 0.24, { after: i * 0.045, wet: 0.5 }));
    s.tone("triangle", 1250, 420, 1.5, 0.2, { after: 0.25, wet: 0.6 });
  },
  caughtOne(_e, { s }) {
    s.hiss("lowpass", 700, 240, 1, 0.12, 0.6, { attack: 0.004, wet: 0.2 });
    // The loom has stopped, so there is room for all of it.
    [12, 15, 19, 24, 27].forEach((n, i) => s.ring("celeste", n, 0.28, { after: 0.2 + i * 0.16, wet: 1 }));
    for (const n of [0, 7]) s.bowed(n, 2.2, 0.06, 1100, 0.7, 1);
  },
  lostOne(_e, { s }) {
    s.hiss("lowpass", 420, 120, 1, 0.18, 0.5, { attack: 0.004, after: 0.35, wet: 1.4 });
    s.pluck(-9, 0.5, 700, { after: 0.7, wet: 1 });
  },

  stops(_e, { voice }) {
    // In the middle of a note. There is no sound for it. That is the sound.
    voice.breakOff();
  },
  listens(_e, { s }) {
    // Eight eyes, or what is left of them, coming round.
    s.hiss("bandpass", 3800, 2600, 14, 0.25, 0.16, { attack: 0.12, wet: 1 });
  },
  heard(_e, { s }) {
    s.clip("shriek", 0.4, { rate: 1.3, wet: 0.7, dur: 0.9 });
    for (const n of [-12, -11, 1]) s.bowed(n, 0.9, 0.15, 1900, 0.02, 0.6);
    s.tone("sine", 110, 36, 0.7, 0.9, { wet: 0.5 });
  },
  through(_e, { s, voice }) {
    voice.breakOff(0.6);
    // The door is pulled to behind you, and she begins again from one.
    s.hiss("bandpass", 420, 240, 3, 0.5, 0.35, { attack: 0.3, wet: 0.8 });
    s.tone("sine", 150, 84, 0.12, 0.45, { after: 0.7, wet: 0.8 });
    [19, 20, 19, 15].forEach((n, i) => s.ring("box", n, 0.12, { after: 1.2 + i * 0.5, wet: 1.4 }));
  }
};
