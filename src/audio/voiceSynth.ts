/**
 * Voices without words. Hers is a reed and a chest: a buzzing source through
 * three formants, singing the vowels of the line on the page in its rhythm. It
 * is low, warm and very slightly wrong, and it comes apart as she does. The
 * freed have the same throat, a tenth of the size.
 */
import type { Utterance, Vowel } from "../story/speech.ts";
import type { Desk } from "./desk.ts";
import { hz } from "./pitch.ts";

const FORMANTS: Record<Vowel, readonly [number, number, number]> = {
  a: [700, 1120, 2450], e: [500, 1750, 2500], i: [310, 2150, 2900], o: [470, 860, 2400], u: [330, 780, 2250]
};
const SHUT = 240;

interface Mouth {
  /** Resting pitch, and the size of the head against ours. */
  pitch: number;
  size: number;
  gain: number;
  breath: number;
  /** 0 whole, 1 in pieces. */
  broken: number;
}

export class VoiceSynth {
  private readonly desk: Desk;
  private now: { g: GainNode; ends: number } | null = null;

  constructor(desk: Desk) {
    this.desk = desk;
  }

  get speaking(): boolean {
    return this.now !== null && this.desk.ctx.currentTime < this.now.ends;
  }

  hers(u: Utterance, broken: number): void {
    this.hush();
    const g = this.say(u, this.desk.ctx.currentTime + 0.03, { pitch: 124, size: 0.9, gain: 1.55 - broken * 0.55, breath: 0.1 + broken * 0.2, broken });
    this.now = { g, ends: this.desk.ctx.currentTime + u.dur };
  }
  /** One of the freed. Each has a voice of its own. */
  theirs(u: Utterance, id: number): void {
    this.say(u, this.desk.ctx.currentTime + 0.05, { pitch: 430 + ((id * 7) % 11) * 22, size: 1.55, gain: 0.5, breath: 0.05, broken: 0 });
  }
  hush(): void {
    const t = this.desk.ctx.currentTime;
    this.now?.g.gain.cancelScheduledValues(t);
    this.now?.g.gain.setTargetAtTime(0, t, 0.05);
    this.now = null;
  }

  private say(u: Utterance, t: number, m: Mouth): GainNode {
    const voice = this.body(t, u.dur + 0.4, m);
    const n = u.syllables.length;
    u.syllables.forEach((s, i) => {
      const at = t + s.at;
      const end = at + s.dur;
      const crack = Math.random() < m.broken * 0.34;
      // Each line runs downhill, leans on its stresses, and settles at its stops.
      const slope = 1.1 - 0.2 * (i / Math.max(1, n - 1));
      const pitch = m.pitch * slope * (s.stress ? 1.13 : 1) * (1 + (Math.random() - 0.5) * (0.05 + m.broken * 0.14));
      voice.pitch(pitch, at, 0.03);
      voice.pitch(pitch * (s.fall ? 0.74 : 0.96), at + s.dur * 0.35, s.dur * 0.35);
      const f = FORMANTS[s.vowel];
      voice.shape([SHUT, f[1] * 0.8, f[2]], at, 0.008);
      voice.shape(f, at + 0.015, 0.03);
      voice.shape([SHUT * 1.2, f[1] * 0.85, f[2]], end - Math.min(0.06, s.dur * 0.3), 0.03);
      const peak = (s.stress ? 1 : 0.68) * (crack ? 0.12 : 1);
      voice.gate.setTargetAtTime(peak, at, 0.022);
      voice.gate.setTargetAtTime(s.fall ? 0 : 0.1, end - 0.05, s.fall ? 0.09 : 0.02);
    });
    return voice.out;
  }

  /** One held note of a tune, on an open "oo". */
  sing(semi: number, t: number, dur: number, gain: number, size = 0.88, broken = 0): void {
    const v = this.body(t, dur + 0.5, { pitch: hz(semi), size, gain, breath: 0.12, broken });
    v.pitch(hz(semi) * 0.97, t, 0.001);
    v.pitch(hz(semi), t + 0.03, 0.05);
    v.shape(FORMANTS.u, t, 0.001);
    v.shape(FORMANTS.o, t + 0.05, 0.16);
    v.shape(FORMANTS.u, t + dur * 0.6, 0.2);
    v.gate.setTargetAtTime(1, t, 0.07);
    v.gate.setTargetAtTime(0, t + dur * 0.86, 0.09);
  }

  private body(t: number, dur: number, m: Mouth): {
    out: GainNode; gate: AudioParam; pitch: (f: number, at: number, k: number) => void; shape: (f: readonly [number, number, number], at: number, k: number) => void;
  } {
    const c = this.desk.ctx;
    const gate = c.createGain();
    gate.gain.setValueAtTime(0, t);
    const out = c.createGain();
    out.gain.value = m.gain;
    const bank = [0.8, 1.5, 1.5].map((k, i) => {
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = [4, 6, 6][i] as number;
      const g = c.createGain();
      g.gain.value = k;
      gate.connect(f).connect(g).connect(out);
      return f;
    });
    // A little of the chest goes straight through, or she would be all mouth.
    const chest = c.createBiquadFilter();
    chest.type = "lowpass";
    chest.frequency.value = 330 * m.size;
    const low = c.createGain();
    low.gain.value = 0.13;
    gate.connect(chest).connect(low).connect(out);
    this.desk.send(out, "voice", 0.35);

    const wander = c.createOscillator();
    wander.frequency.value = 5.2;
    const depth = c.createGain();
    depth.gain.value = 13 + m.broken * 26;
    wander.connect(depth);
    // The second reed is an octave down and a shade flat: company she should not have.
    const reeds = [[1, 0, 0.5], [1, 11, 0.3], [0.5, -17, 0.3]].map(([ratio, cents, k]) => {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.detune.value = cents as number;
      depth.connect(o.detune);
      const g = c.createGain();
      g.gain.value = k as number;
      o.connect(g).connect(gate);
      return { o, ratio: ratio as number };
    });
    const air = c.createBufferSource();
    air.buffer = this.desk.noise;
    air.loop = true;
    const breath = c.createGain();
    breath.gain.value = m.breath;
    air.connect(breath).connect(gate);
    for (const { o, ratio } of reeds) o.frequency.setValueAtTime(m.pitch * ratio, t);
    for (const n of [wander, air, ...reeds.map((r) => r.o)]) {
      n.start(t);
      n.stop(t + dur);
    }
    return {
      out,
      gate: gate.gain,
      pitch: (f, at, k) => reeds.forEach(({ o, ratio }) => o.frequency.setTargetAtTime(f * ratio, at, k)),
      shape: (f, at, k) => bank.forEach((b, i) => b.frequency.setTargetAtTime((f[i] as number) * m.size, at, k))
    };
  }
}
