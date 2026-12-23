/** The instruments: one mixing desk, a few strings and bells rendered once, and noise. */

/** Everything is tuned to D minor. Semitones from D3. */
export const hz = (semi: number): number => 146.832 * Math.pow(2, semi / 12);

/** A channel of the desk. What it sends to the room fades with it. */
export interface Bus {
  /** Where players plug in, and the fader it leads to. */
  in: AudioNode;
  dry: GainNode;
  wet: GainNode;
}
export type Channel = "music" | "sfx" | "voice";
type Struck = "string" | "celeste" | "box" | "bell";
/** The note each rendered sound was struck at. */
const STRUCK_AT: Record<Struck, number> = { string: 0, celeste: 24, box: 24, bell: 19 };

const SR = 44100;

/** A tall brick shaft: long, dark tail. A room has to be built at the rate it is used at. */
function shaft(rate: number): AudioBuffer {
  const len = Math.floor(rate * 2.8);
  const ir = new AudioBuffer({ numberOfChannels: 2, length: len, sampleRate: rate });
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      lp += ((Math.random() * 2 - 1) * Math.pow(1 - u, 2.6) - lp) * (0.5 - 0.42 * u);
      d[i] = lp;
    }
  }
  return ir;
}

/** One plucked gut string (Karplus-Strong). */
function gut(): AudioBuffer {
  const buf = new AudioBuffer({ length: Math.floor(SR * 2.4), sampleRate: SR });
  const d = buf.getChannelData(0);
  const n = Math.round(SR / hz(0));
  const ring = new Float32Array(n);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp += (Math.random() * 2 - 1 - lp) * 0.42;
    ring[i] = lp;
  }
  let j = 0;
  for (let i = 0; i < d.length; i++) {
    const k = (j + 1) % n;
    const v = ring[j] as number;
    d[i] = v * Math.min(1, i / 40);
    ring[j] = (v * 0.52 + (ring[k] as number) * 0.48) * 0.9965;
    j = k;
  }
  return buf;
}

/** Struck metal: [ratio, strength, length] of each way it rings. */
function modes(semi: number, dur: number, attack: number, list: readonly (readonly [number, number, number])[]): AudioBuffer {
  const buf = new AudioBuffer({ length: Math.floor(SR * dur), sampleRate: SR });
  const d = buf.getChannelData(0);
  const f = hz(semi);
  const sum = list.reduce((a, [, k]) => a + k, 0);
  for (let i = 0; i < d.length; i++) {
    const t = i / SR;
    let v = 0;
    for (const [r, k, l] of list) v += k * Math.sin(6.28318 * f * r * t) * Math.exp((-5.5 * t) / (dur * l));
    d[i] = (v / sum) * Math.min(1, t / attack) * Math.min(1, (dur - t) * 20);
  }
  return buf;
}

/** Everything that takes time to make, made once. */
interface Stock {
  noise: AudioBuffer;
  struck: Record<Struck, AudioBuffer>;
}
let shelf: Stock | null = null;
/** Call it while nothing is happening, so that the first key press is not the one that waits. */
export function stock(): Stock {
  if (shelf) return shelf;
  const noise = new AudioBuffer({ length: SR * 2, sampleRate: SR });
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  shelf = {
    noise,
    struck: {
      string: gut(),
      // A felt hammer on a steel plate; a comb plucked by a pin; a brass cup.
      celeste: modes(24, 1.7, 0.004, [[1, 1, 1], [2.0, 0.12, 0.7], [3.98, 0.32, 0.35], [9.1, 0.07, 0.12]]),
      box: modes(24, 1.5, 0.001, [[1, 1, 1], [2.01, 0.2, 0.6], [5.42, 0.3, 0.22], [8.9, 0.14, 0.08]]),
      bell: modes(19, 3.4, 0.001, [[0.5, 0.18, 1], [1, 1, 0.8], [1.19, 0.4, 0.6], [2.0, 0.5, 0.45], [2.74, 0.3, 0.3], [4.1, 0.2, 0.18]])
    }
  };
  return shelf;
}

export class Synth {
  readonly ctx: AudioContext;
  readonly out: GainNode;
  readonly noise: AudioBuffer;
  readonly bus: Record<Channel, Bus>;
  private struck: Record<Struck, AudioBuffer>;

  constructor(c: AudioContext) {
    this.ctx = c;
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.18;
    this.out = c.createGain();
    // Trim the inaudible bottom, then round off whatever the limiter lets through.
    const cut = c.createBiquadFilter();
    cut.type = "highpass";
    cut.frequency.value = 42;
    const soft = c.createWaveShaper();
    const curve = new Float32Array(1025);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 512 - 1) * 1.6) * 0.92;
    soft.curve = curve;
    const trim = c.createGain();
    trim.gain.value = 0.625;
    limiter.connect(cut).connect(trim).connect(soft).connect(this.out).connect(c.destination);

    const { noise, struck } = stock();
    this.noise = noise;
    this.struck = struck;
    const conv = c.createConvolver();
    conv.buffer = shaft(c.sampleRate);
    conv.connect(limiter);
    const bus = (): Bus => {
      const dry = c.createGain();
      const wet = c.createGain();
      dry.connect(limiter);
      wet.connect(conv);
      return { in: dry, dry, wet };
    };
    this.bus = { music: bus(), sfx: bus(), voice: bus() };
  }

  /** Puts stages between a channel's players and its fader. */
  insert(to: Channel, stages: readonly AudioNode[]): void {
    const all = [...stages, this.bus[to].dry];
    all.slice(1).forEach((n, i) => (all[i] as AudioNode).connect(n));
    this.bus[to].in = all[0] as AudioNode;
  }

  env(at: number, peak: number, attack: number, decay: number, wet = 0, to: Channel = "sfx", pan = 0): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    this.send(g, to, wet, pan);
    return g;
  }
  send(n: AudioNode, to: Channel, wet: number, pan = 0): void {
    const c = this.ctx;
    let from = n;
    if (pan !== 0) {
      from = c.createStereoPanner();
      (from as StereoPannerNode).pan.value = pan;
      n.connect(from);
    }
    from.connect(this.bus[to].in);
    if (wet <= 0) return;
    const w = c.createGain();
    w.gain.value = wet;
    from.connect(w).connect(this.bus[to].wet);
  }

  /** `at` counts from now for sounds, and is a time on the clock for music. */
  tone(type: OscillatorType, from: number, to: number, dur: number, peak: number, at = 0, wet = 0.2): void {
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    o.connect(this.env(t, peak, 0.004, dur, wet));
    o.start(t);
    o.stop(t + dur + 0.1);
  }
  hush(type: BiquadFilterType, from: number, to: number, q: number, dur: number, peak: number, attack = 0.004, at = 0, wet = 0.2, pan = 0): void {
    this.puff(type, from, to, q, dur, peak, attack, this.ctx.currentTime + at, wet, "sfx", pan);
  }
  puff(type: BiquadFilterType, from: number, to: number, q: number, dur: number, peak: number, attack: number, t: number, wet: number, bus: Channel, pan = 0): void {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + attack + dur);
    s.connect(f).connect(this.env(t, peak, attack, dur, wet, bus, pan));
    s.start(t, Math.random());
    s.stop(t + attack + dur + 0.1);
  }

  strike(what: Struck, semi: number, peak: number, t: number, bright: number, bus: Channel, wet = 0.5, pan = 0): void {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.struck[what];
    s.playbackRate.value = Math.pow(2, (semi - STRUCK_AT[what]) / 12);
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = bright;
    const g = c.createGain();
    g.gain.value = peak;
    s.connect(f).connect(g);
    this.send(g, bus, wet, pan);
    s.start(t);
  }
  pluck(semi: number, peak: number, at: number, bright: number, bus: Channel, wet = 0.5): void {
    this.strike("string", semi, peak, at, bright, bus, wet);
  }

  /** A bowed string: slow to speak, never quite still. */
  bowed(semi: number, t: number, dur: number, peak: number, bright: number, bus: Channel = "music", attack = 0.12, wet = 0.6, pan = 0): void {
    const c = this.ctx;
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
    this.send(g, bus, wet, pan);
  }

  /** A wet finger on the rim of a glass. */
  glass(semi: number, t: number, dur: number, peak: number, wet = 0.9, pan = 0): void {
    const c = this.ctx;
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
    this.send(g, "music", wet, pan);
  }

  bass(semi: number, t: number, peak: number, dur: number): void {
    const g = this.env(t, peak, 0.012, dur, 0, "music");
    // The octave is what a small speaker lets you hear of it.
    for (const [up, k] of [[0, 0.75], [12, 0.45]] as const) {
      const o = this.ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = hz(semi + up);
      const v = this.ctx.createGain();
      v.gain.value = k;
      o.connect(v).connect(g);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
  }
  thump(t: number, peak: number, from = 92): void {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(from * 0.42, t + 0.12);
    o.connect(this.env(t, peak, 0.003, 0.22, 0.08, "music"));
    o.start(t);
    o.stop(t + 0.35);
  }
}
