/**
 * One-off sounds, for the cues to play. The first few numbers are what a sound
 * is; the rest is by name. Every `after` counts in seconds from now.
 */
import type { Desk } from "../desk.ts";
import { Instruments } from "../instruments.ts";
import type { Clip } from "./clips.ts";

interface Space {
  /** Seconds to wait first. */
  after?: number;
  /** How much of it the room hears. */
  wet?: number;
  /** -1 left, 1 right. */
  pan?: number;
}

export class Sounds {
  readonly clips = new Map<Clip, AudioBuffer>();
  private readonly desk: Desk;
  private readonly play: Instruments;

  constructor(desk: Desk) {
    this.desk = desk;
    this.play = new Instruments(desk, "sfx");
  }

  private get now(): number {
    return this.desk.ctx.currentTime;
  }

  /** A note that slides from one pitch to another. */
  tone(type: OscillatorType, from: number, to: number, dur: number, peak: number, { after = 0, wet = 0.2, pan = 0 }: Space = {}): void {
    this.play.tone(type, from, to, dur, peak, this.now + after, wet, pan);
  }
  /** A felt ball off a drum. */
  boing(peak: number, { after = 0, wet = 0.2 }: Space = {}): void {
    this.play.boing(this.now + after, peak, wet);
  }
  /** A breath of noise through a moving filter. */
  hiss(type: BiquadFilterType, from: number, to: number, q: number, dur: number, peak: number, { attack = 0.004, after = 0, wet = 0.2, pan = 0 }: Space & { attack?: number } = {}): void {
    this.play.puff(type, from, to, q, dur, peak, attack, this.now + after, wet, pan);
  }
  /** The string you hang by. */
  pluck(semi: number, peak: number, bright: number, { after = 0, wet = 0.5 }: Space = {}): void {
    this.play.pluck(semi, peak, this.now + after, bright, wet);
  }
  ring(what: "bell" | "box" | "celeste", semi: number, peak: number, { after = 0, wet = 0.8, pan = 0 }: Space = {}): void {
    this.play.strike(what, semi, peak, this.now + after, 6500, wet, pan);
  }
  bowed(semi: number, dur: number, peak: number, bright: number, attack: number, wet?: number): void {
    this.play.bowed(semi, this.now, dur, peak, bright, attack, wet);
  }

  /** A recording, never at quite the same pitch twice. */
  clip(name: Clip, gain: number, { rate = 1, wet = 0.15, offset = 0, dur }: { rate?: number; wet?: number; offset?: number; dur?: number } = {}): void {
    const sound = this.clips.get(name);
    if (!sound) return;
    const { ctx } = this.desk;
    const s = ctx.createBufferSource();
    s.buffer = sound;
    s.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    const g = ctx.createGain();
    g.gain.value = gain;
    s.connect(g);
    this.desk.send(g, "sfx", wet);
    if (dur === undefined) {
      s.start(0, offset);
      return;
    }
    g.gain.setValueAtTime(gain, ctx.currentTime + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + dur);
    s.start(0, offset, dur * rate * 1.1);
  }
}
