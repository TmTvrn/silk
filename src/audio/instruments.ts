/** The players, sitting at one channel of the desk. `t` is always a time on its clock. */
import type { Channel, Desk } from "./desk.ts";
import { hz } from "./pitch.ts";
import type { Struck } from "./stock.ts";
import { STRUCK_AT, stock } from "./stock.ts";

export class Instruments {
  private readonly desk: Desk;
  private readonly channel: Channel;

  constructor(desk: Desk, channel: Channel) {
    this.desk = desk;
    this.channel = channel;
  }

  private envelope(t: number, peak: number, attack: number, decay: number, wet = 0, pan = 0): GainNode {
    return this.desk.envelope(this.channel, t, peak, attack, decay, wet, pan);
  }

  /** A note that slides from one pitch to another. */
  tone(type: OscillatorType, from: number, to: number, dur: number, peak: number, t: number, wet = 0.2, pan = 0): void {
    const o = this.desk.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    o.connect(this.envelope(t, peak, 0.004, dur, wet, pan));
    o.start(t);
    o.stop(t + dur + 0.1);
  }
  /** Something rubbery struck: its pitch springs up and wobbles to rest. */
  boing(t: number, peak: number, wet = 0.2): void {
    const c = this.desk.ctx;
    const o = c.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(230, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.07);
    o.frequency.exponentialRampToValueAtTime(340, t + 0.34);
    const lfo = c.createOscillator();
    lfo.frequency.value = 17;
    const depth = c.createGain();
    depth.gain.setValueAtTime(90, t);
    depth.gain.exponentialRampToValueAtTime(4, t + 0.34);
    lfo.connect(depth).connect(o.frequency);
    o.connect(this.envelope(t, peak, 0.006, 0.34, wet));
    for (const n of [o, lfo]) {
      n.start(t);
      n.stop(t + 0.45);
    }
  }
  /** A breath of noise through a moving filter. */
  puff(type: BiquadFilterType, from: number, to: number, q: number, dur: number, peak: number, attack: number, t: number, wet: number, pan = 0): void {
    const s = this.desk.ctx.createBufferSource();
    s.buffer = this.desk.noise;
    s.loop = true;
    const f = this.desk.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + attack + dur);
    s.connect(f).connect(this.envelope(t, peak, attack, dur, wet, pan));
    s.start(t, Math.random());
    s.stop(t + attack + dur + 0.1);
  }

  /** Something rendered once, played at any pitch. */
  strike(what: Struck, semi: number, peak: number, t: number, bright: number, wet = 0.5, pan = 0): void {
    const c = this.desk.ctx;
    const s = c.createBufferSource();
    s.buffer = stock().struck[what];
    s.playbackRate.value = Math.pow(2, (semi - STRUCK_AT[what]) / 12);
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = bright;
    const g = c.createGain();
    g.gain.value = peak;
    s.connect(f).connect(g);
    this.desk.send(g, this.channel, wet, pan);
    s.start(t);
  }
  pluck(semi: number, peak: number, t: number, bright: number, wet = 0.5): void {
    this.strike("string", semi, peak, t, bright, wet);
  }

  /** A bowed string: slow to speak, never quite still. */
  bowed(semi: number, t: number, dur: number, peak: number, bright: number, attack = 0.12, wet = 0.6, pan = 0): void {
    const c = this.desk.ctx;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 0.8;
    f.frequency.value = bright;
    const g = c.createGain();
    const a = Math.min(attack, dur * 0.45);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, dur * 0.7));
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.1);
    const lfo = c.createOscillator();
    lfo.frequency.value = 4.6 + Math.random() * 0.9;
    const depth = c.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(9, t + Math.min(0.5, dur));
    lfo.connect(depth);
    for (const cents of [-5, 6]) {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = hz(semi);
      o.detune.value = cents;
      depth.connect(o.detune);
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.2);
    }
    lfo.start(t);
    lfo.stop(t + dur + 0.2);
    f.connect(g);
    this.desk.send(g, this.channel, wet, pan);
  }

  /** A wet finger on the rim of a glass. */
  glass(semi: number, t: number, dur: number, peak: number, wet = 0.9, pan = 0): void {
    const c = this.desk.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(0.5, dur * 0.4));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    for (const [r, k] of [[1, 1], [2.004, 0.16], [3.01, 0.07]] as const) {
      const o = c.createOscillator();
      o.frequency.value = hz(semi) * r;
      const v = c.createGain();
      v.gain.value = k;
      o.connect(v).connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    this.desk.send(g, this.channel, wet, pan);
  }

  bass(semi: number, t: number, peak: number, dur: number): void {
    const g = this.envelope(t, peak, 0.012, dur);
    // The octave is what a small speaker lets you hear of it.
    for (const [up, k] of [[0, 0.75], [12, 0.45]] as const) {
      const o = this.desk.ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = hz(semi + up);
      const v = this.desk.ctx.createGain();
      v.gain.value = k;
      o.connect(v).connect(g);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
  }
  /** Felt more than heard. */
  thump(t: number, peak: number, from = 92): void {
    const o = this.desk.ctx.createOscillator();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(from * 0.42, t + 0.12);
    o.connect(this.envelope(t, peak, 0.003, 0.22, 0.08));
    o.start(t);
    o.stop(t + 0.35);
  }
}
