/** The mixing desk: three channels, one room they all send to, and a limiter on the way out. */
import { shaftEcho, stock } from "./stock.ts";

/** A channel of the desk. What it sends to the room fades with it. */
export interface Strip {
  /** Where players plug in, and the fader it leads to. */
  in: AudioNode;
  dry: GainNode;
  wet: GainNode;
}
export type Channel = "music" | "sfx" | "voice";

export class Desk {
  readonly ctx: AudioContext;
  readonly out: GainNode;
  readonly noise: AudioBuffer;
  readonly channels: Record<Channel, Strip>;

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

    this.noise = stock().noise;
    const conv = c.createConvolver();
    conv.buffer = shaftEcho(c.sampleRate);
    conv.connect(limiter);
    const strip = (): Strip => {
      const dry = c.createGain();
      const wet = c.createGain();
      dry.connect(limiter);
      wet.connect(conv);
      return { in: dry, dry, wet };
    };
    this.channels = { music: strip(), sfx: strip(), voice: strip() };
  }

  /** Puts stages between a channel's players and its fader. */
  insert(to: Channel, stages: readonly AudioNode[]): void {
    const all = [...stages, this.channels[to].dry];
    all.slice(1).forEach((n, i) => (all[i] as AudioNode).connect(n));
    this.channels[to].in = all[0] as AudioNode;
  }

  /** A note's rise and fall, already plugged in. */
  envelope(to: Channel, at: number, peak: number, attack: number, decay: number, wet = 0, pan = 0): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    this.send(g, to, wet, pan);
    return g;
  }
  /** Plugs a player into a channel, with some of it (`wet`) going to the room. */
  send(n: AudioNode, to: Channel, wet: number, pan = 0): void {
    const c = this.ctx;
    let from = n;
    if (pan !== 0) {
      from = c.createStereoPanner();
      (from as StereoPannerNode).pan.value = pan;
      n.connect(from);
    }
    from.connect(this.channels[to].in);
    if (wet <= 0) return;
    const w = c.createGain();
    w.gain.value = wet;
    from.connect(w).connect(this.channels[to].wet);
  }
}
