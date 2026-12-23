import type { Cues } from "./cues.ts";
import { soundWindup } from "./windups.ts";

/** What she does, and what you do to her. */
export const WEAVER_CUES: Cues = {
  wake(_e, { s }) {
    s.clip("shriek", 0.55, { rate: 0.85, wet: 0.5, dur: 2.4 });
    s.tone("sine", 60, 30, 1.6, 0.7, { wet: 0.4 });
  },
  windup(e, { s }, sim) {
    soundWindup(s, e.attack, sim.weaver.modeLength);
  },
  spit(_e, { s }) {
    s.hiss("bandpass", 3000, 600, 1.2, 0.14, 0.5, { attack: 0.002 });
    s.clip("shot", 0.4, { rate: 1.3, wet: 0.2, offset: 0.95, dur: 0.5 });
  },
  splat(_e, { s }) {
    s.clip("splat", 0.42);
  },
  drop(_e, { s }) {
    s.hiss("bandpass", 300, 1700, 1.1, 0.25, 0.6, { attack: 0.05 });
  },
  land(_e, { s }) {
    s.tone("sine", 120, 28, 0.6, 1, { wet: 0.5 });
    s.hiss("lowpass", 1700, 120, 0.7, 0.4, 0.75, { attack: 0.001, wet: 0.5 });
  },
  yank(e, { s }) {
    s.pluck(-12, 1.1, 2400, { wet: 0.6 });
    if (e.held) s.clip("hiss", 0.5, { rate: 0.85, wet: 0.4, dur: 1.2 });
  },
  bite(_e, { s }) {
    s.clip("bite", 0.5, { rate: 0.9 });
  },
  claws(e, { s }) {
    // Two edges drawn along each other, faster and faster, until they meet.
    s.hiss("bandpass", 1300, 4200, 5, 0.05, 0.9, { attack: e.time * 0.9, wet: 0.2 });
    for (let i = 0; i < 5; i++) s.hiss("bandpass", 2100 + i * 380, 1700, 6, 0.04, 0.8, { attack: 0.002, after: e.time * (1 - Math.pow(1 - i / 5, 1.6)), wet: 0.2 });
  },
  weave(_e, { s }) {
    s.pluck(-1, 0.7, 5200, { wet: 0.7 });
    s.pluck(6, 0.5, 6200, { wet: 0.7, after: 0.02 });
    s.ring("box", 30, 0.16, { after: 0.01, wet: 0.6 });
  },
  hit(e, { s }) {
    if (e.damage === 0) {
      s.hiss("lowpass", 700, 200, 0.7, 0.08, 0.3);
      return;
    }
    s.tone("sine", 170, 38, 0.34, 0.85 + e.damage * 0.06, { wet: 0.3 });
    s.hiss("lowpass", 5200, 260, 0.8, 0.16, 0.55, { attack: 0.001, wet: 0.35 });
    s.clip("hit", 0.36 + e.damage * 0.06, { rate: 1.05 });
    if (e.damage >= 3) s.clip("shriek", 0.3, { rate: 1.1, wet: 0.4, dur: 1.6 });
  },
  leg(e, band, sim) {
    const { s } = band;
    s.clip("snap", 0.75, { rate: 0.72, wet: 0.4 });
    s.hiss("highpass", 1400, 3800, 1, 0.12, 0.5, { attack: 0.001, after: 0.02, wet: 0.5 });
    s.tone("triangle", 330, 70, 0.3, 0.35, { after: 0.02, wet: 0.5 });
    band.broken = 1 - e.left / 8;
    if (sim.act !== "fight") return;
    s.clip("shriek", 0.42, { rate: 0.75, wet: 0.5, dur: 2.6 });
    s.tone("sine", 52, 27, 1.8, 0.8, { wet: 0.5 });
  },
  half(_e, band) {
    const { s } = band;
    band.music.turn();
    s.clip("shriek", 0.34, { rate: 0.9, wet: 0.5, dur: 1.4 });
  },
  duel(_e, { s }) {
    s.clip("shriek", 0.36, { rate: 0.7, wet: 0.6, dur: 2 });
    for (const n of [-12, -11]) s.bowed(n, 1.4, 0.16, 700, 0.5);
  },
  haul(e, { s }) {
    // Her weight going on to one set of feet, then the other.
    s.hiss("lowpass", 420, 130, 1, 0.13, 0.17, { attack: 0.006, wet: 0.3, pan: e.set ? 0.5 : -0.5 });
    s.hiss("bandpass", 880 + e.set * 170, 620, 11, 0.09, 0.1, { attack: 0.02, after: 0.04, wet: 0.4, pan: e.set ? 0.5 : -0.5 });
  },
  slipping(_e, { s }) {
    s.clip("death", 0.4, { rate: 0.8, wet: 0.6 });
    s.tone("sine", 90, 25, 1.4, 0.9, { wet: 0.6 });
  },
  hanging(_e, { s }) {
    s.pluck(-12, 1.1, 1500, { wet: 1 });
    s.tone("sine", 75, 36, 0.8, 0.7, { wet: 0.6 });
  },
  kept(_e, { s }) {
    // It does not sound like a mistake. That is the trouble with it.
    for (const n of [-12, 0, 3, 7]) s.bowed(n, 4.2, 0.12, 900, 1.4, 1);
  },
  letgo(_e, { s }) {
    s.pluck(12, 0.9, 5000, { wet: 1 });
    s.hiss("bandpass", 1300, 170, 0.9, 2.6, 0.22, { attack: 0.1, after: 0.1, wet: 0.7 });
  }
};
