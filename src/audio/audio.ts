/**
 * Sound. The line is the lead instrument: its pitch is its tension, and it lands
 * exactly on the octave when it is full, so the fight can be played by ear.
 * Everything else (drone, plucked ostinato, heartbeat) is in D minor around it.
 */
import type { Sim } from "../sim/sim.ts";
import type { SimEvent } from "../sim/events.ts";
import type { Attack } from "../sim/types.ts";
import { LOUD } from "../app/save.ts";
import { LINE, SLIME } from "../sim/tuning.ts";
import { Score, TUNE_NOTES, liftNear } from "./score.ts";
import { utter } from "../story/speech.ts";
import type { Utterance } from "../story/speech.ts";
import { Synth, hz } from "./synth.ts";
import { Throat } from "./throat.ts";

const CLIPS = {
  fling: "player_fling",
  stick: "stuck-in-web-shot_stick-to-surface",
  shot: "web_shot",
  splat: "web_splat",
  snap: "web_break",
  struck: "web_hit_player",
  hiss: "boss_annoyed",
  hit: "boss_hit",
  shriek: "boss_hit_spider_sounds",
  death: "boss_death",
  pop: "health_bug_rupture",
  bite: "touched_spike",
  slow: "player_death_slowmo",
  wings: "health_bug_fly_1",
  strain: "stage3_tether_stretch",
  ratchet: "tether_ratchet"
} as const;
/** Recordings that run underneath and are faded up while something lasts. */
const BEDS = ["wings", "strain", "ratchet"] as const;
type Clip = keyof typeof CLIPS;

/** How loud a setting of 0 to 5 is. */
const level = (n: number): number => Math.pow(n / LOUD, 1.6);
/** Where the lift bell is struck, floor by floor: up the scale she sings in. */
const BELL = [12, 14, 15, 17, 19, 20, 22, 24] as const;

export class Audio {
  muted = false;
  private levels = { music: LOUD, sound: LOUD, voice: LOUD };
  private s: Synth | null = null;
  private score!: Score;
  private throat!: Throat;
  /** Music gives way to her, and goes behind a door for the menu. */
  private duck!: GainNode;
  private door!: BiquadFilterNode;
  /** Everything from the shaft itself, stopped while the menu is open. */
  private shaft!: GainNode;
  private clips = new Map<Clip, AudioBuffer>();
  private beds = new Map<Clip, { g: GainNode; s: AudioBufferSourceNode }>();
  private bow!: { a: OscillatorNode; b: OscillatorNode; o: OscillatorNode; f: BiquadFilterNode; g: GainNode; og: GainNode };
  private rush!: { f: BiquadFilterNode; g: GainNode };
  private winch!: { o: OscillatorNode; f: BiquadFilterNode; g: GainNode };
  /** How many of the freed are there to sing at the end. */
  company = 0;
  private links = 0;
  private freed = 0;
  private broken = 0;

  /** Browsers only allow sound after a gesture; call from every one. */
  unlock(): void {
    if (this.s) {
      if (this.s.ctx.state === "suspended" && !document.hidden) void this.s.ctx.resume();
      return;
    }
    try {
      this.build(new AudioContext({ latencyHint: "interactive" }));
    } catch {
      this.s = null;
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.s) this.s.out.gain.setTargetAtTime(m ? 0 : 0.9, this.s.ctx.currentTime, 0.03);
  }
  setLevels(l: { music: number; sound: number; voice: number }): void {
    this.levels = { music: l.music, sound: l.sound, voice: l.voice };
    const s = this.s;
    if (!s) return;
    const now = s.ctx.currentTime;
    for (const [bus, v, k] of [["music", l.music, 0.62], ["sfx", l.sound, 0.9], ["voice", l.voice, 1.15]] as const) {
      s.bus[bus].dry.gain.setTargetAtTime(level(v) * k, now, 0.03);
      s.bus[bus].wet.gain.setTargetAtTime(level(v) * 0.5, now, 0.03);
    }
  }
  /** Lets a change of volume be heard. */
  sample(k: "music" | "sound" | "voice"): void {
    if (!this.s) return;
    if (k === "sound") this.pluck(12, 0.5, 6000);
    else if (k === "voice") this.throat.hers(utter("Hold on."), 0);
  }
  tick(on: "move" | "pick" | "back"): void {
    if (this.s) this.s.pluck({ move: 12, pick: 19, back: 7 }[on], on === "move" ? 0.13 : 0.24, this.s.ctx.currentTime, on === "move" ? 2600 : 3600, "sfx", 0.35);
  }
  suspend(): void {
    if (this.s?.ctx.state === "running") void this.s.ctx.suspend();
  }
  resume(): void {
    if (this.s?.ctx.state === "suspended") void this.s.ctx.resume();
  }

  /** Her line, in the rhythm of its words. */
  speak(u: Utterance): void {
    if (this.s) this.throat.hers(u, this.broken);
  }
  hush(): void {
    if (this.s) this.throat.hush();
  }
  squeak(u: Utterance, id: number): void {
    if (this.s) this.throat.theirs(u, id);
  }

  private build(c: AudioContext): void {
    const s = new Synth(c);
    this.s = s;
    s.out.gain.value = this.muted ? 0 : 0.9;
    this.throat = new Throat(s);
    // Two more stages on the music's way to the desk.
    this.duck = c.createGain();
    this.door = c.createBiquadFilter();
    this.door.type = "lowpass";
    this.door.frequency.value = 20000;
    s.insert("music", [this.door, this.duck]);
    this.score = new Score(s, this.throat);
    this.shaft = c.createGain();
    s.send(this.shaft, "sfx", 0.25);
    this.setLevels(this.levels);

    const a = c.createOscillator();
    const b = c.createOscillator();
    const o = c.createOscillator();
    a.type = b.type = "sawtooth";
    b.detune.value = 9;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 2.4;
    const g = c.createGain();
    g.gain.value = 0;
    const og = c.createGain();
    og.gain.value = 0;
    a.connect(f);
    b.connect(f);
    f.connect(g);
    o.connect(og);
    for (const n of [g, og]) s.send(n, "sfx", 1);
    for (const n of [a, b, o]) n.start();
    this.bow = { a, b, o, f, g, og };

    this.rush = this.loop(c, "bandpass", 600, 0.7);
    const w = this.loop(c, "lowpass", 170, 1.2);
    const chain = c.createOscillator();
    chain.type = "sawtooth";
    chain.frequency.value = 46;
    const cg = c.createGain();
    cg.gain.value = 0.13;
    chain.connect(cg).connect(w.f);
    chain.start();
    this.winch = { o: chain, ...w };

    for (const [name, file] of Object.entries(CLIPS) as [Clip, string][]) {
      void fetch(`${import.meta.env.BASE_URL}sfx/${file}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((buf) => c.decodeAudioData(buf))
        .then((buf) => {
          this.clips.set(name, buf);
          if ((BEDS as readonly Clip[]).includes(name)) this.bed(c, name, buf);
        })
        .catch(() => undefined);
    }
  }

  /** Noise that never stops, turned up when there is a reason for it. */
  private loop(c: AudioContext, type: BiquadFilterType, freq: number, q: number): { f: BiquadFilterNode; g: GainNode } {
    const s = c.createBufferSource();
    s.buffer = (this.s as Synth).noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(f).connect(g).connect(this.shaft);
    s.start(0, Math.random());
    return { f, g };
  }
  private bed(c: AudioContext, name: Clip, buf: AudioBuffer): void {
    const s = c.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(g).connect(this.shaft);
    s.start(0, Math.random() * buf.duration);
    this.beds.set(name, { g, s });
  }
  private setBed(name: (typeof BEDS)[number], gain: number, rate: number, now: number): void {
    const b = this.beds.get(name);
    if (!b) return;
    b.g.gain.setTargetAtTime(gain, now, gain > 0 ? 0.08 : 0.05);
    b.s.playbackRate.setTargetAtTime(rate, now, 0.05);
  }

  private tone(...a: Parameters<Synth["tone"]>): void {
    this.s?.tone(...a);
  }
  private hiss(...a: Parameters<Synth["hush"]>): void {
    this.s?.hush(...a);
  }
  private pluck(semi: number, peak: number, bright: number, wet = 0.5, after = 0): void {
    if (this.s) this.s.pluck(semi, peak, this.s.ctx.currentTime + after, bright, "sfx", wet);
  }
  private ring(what: "bell" | "box" | "celeste", semi: number, peak: number, after = 0, wet = 0.8, pan = 0): void {
    if (this.s) this.s.strike(what, semi, peak, this.s.ctx.currentTime + after, 6500, "sfx", wet, pan);
  }
  private clip(name: Clip, gain: number, rate = 1, wet = 0.15, offset = 0, dur?: number): void {
    const b = this.clips.get(name);
    if (!this.s || !b) return;
    const c = this.s.ctx;
    const s = c.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    const g = c.createGain();
    g.gain.value = gain;
    s.connect(g);
    this.s.send(g, "sfx", wet);
    if (dur !== undefined) {
      g.gain.setValueAtTime(gain, c.currentTime + dur * 0.7);
      g.gain.linearRampToValueAtTime(0, c.currentTime + dur);
      s.start(0, offset, dur * rate * 1.1);
    } else s.start(0, offset);
  }

  private wind(kind: Attack, dur: number): void {
    // Four attacks, four unmistakable sounds, each peaking as it lands.
    if (kind === "spit") {
      this.hiss("bandpass", 500, 5200, 5, 0.06, 0.34, dur, 0, 0.3);
      this.clip("hiss", 0.28, 1.25, 0.3, 0, dur);
    } else if (kind === "drop") {
      let t = 0;
      let gap = 0.13;
      while (t < dur - 0.03) {
        this.hiss("bandpass", 2100 + Math.random() * 900, 1500, 7, 0.035, 0.5, 0.002, t, 0.25);
        t += gap;
        gap = Math.max(0.034, gap * 0.88);
      }
      this.tone("sine", 46, 82, dur, 0.34, 0, 0.1);
    } else if (kind === "yank") {
      this.tone("sawtooth", 58, 116, dur * 1.05, 0.1, 0, 0.6);
      for (let i = 0; i < 7; i++) this.hiss("bandpass", 420 + i * 90, 300, 9, 0.09, 0.42, 0.003, (i / 7) * dur, 0.35);
    } else {
      // Thread off a spool, faster and faster, one wall to the other.
      for (let i = 0; i < 9; i++) {
        const t = dur * (1 - Math.pow(1 - i / 9, 1.5));
        this.pluck([0, 1, 3, 1, 5, 3, 7, 6, 8][i] as number, 0.3, 2400 + i * 300, 0.3, t);
        this.hiss("highpass", 3400, 5200, 1, 0.05, 0.12, 0.01, t, 0.2, i / 4.5 - 1);
      }
    }
  }

  on(e: SimEvent, sim: Sim): void {
    if (!this.s) return;
    const now = this.s.ctx.currentTime;
    switch (e.type) {
      case "cling":
        this.clip("stick", 0.9);
        this.hiss("lowpass", 900, 200, 0.7, 0.07, 0.3, 0.002, 0, 0.1);
        break;
      case "full":
        this.pluck(12, 0.5, 6000, 0.6);
        break;
      case "slip":
        this.clip("snap", 0.4, 1.3);
        this.hiss("bandpass", 1800, 500, 2, 0.22, 0.3);
        break;
      case "leap":
        this.hiss("bandpass", 700, 1500, 1.2, 0.12, 0.16);
        break;
      case "fling": {
        const semi = e.power >= LINE.FULL ? 12 : Math.round(e.power * 12);
        this.pluck(semi, 0.55 + e.power * 0.55, 1600 + e.power * 6500, 0.5);
        if (e.power > 0.3) this.clip("fling", 0.3 + 0.35 * e.power, 0.95 + e.power * 0.15);
        this.hiss("bandpass", 500, 2400 * (0.4 + e.power), 1, 0.26, 0.24 * e.power, 0.03);
        break;
      }
      case "hit":
        if (e.damage === 0) {
          this.hiss("lowpass", 700, 200, 0.7, 0.08, 0.3);
          break;
        }
        this.tone("sine", 170, 38, 0.34, 0.85 + e.damage * 0.06, 0, 0.3);
        this.hiss("lowpass", 5200, 260, 0.8, 0.16, 0.55, 0.001, 0, 0.35);
        this.clip("hit", 0.36 + e.damage * 0.06, 1.05);
        if (e.damage >= 3) this.clip("shriek", 0.3, 1.1, 0.4, 0, 1.6);
        break;
      case "leg":
        this.clip("snap", 0.75, 0.72, 0.4);
        this.hiss("highpass", 1400, 3800, 1, 0.12, 0.5, 0.001, 0.02, 0.5);
        this.tone("triangle", 330, 70, 0.3, 0.35, 0.02, 0.5);
        this.broken = 1 - e.left / 8;
        if (sim.act !== "fight") break;
        this.clip("shriek", 0.42, 0.75, 0.5, 0, 2.6);
        this.tone("sine", 52, 27, 1.8, 0.8, 0, 0.5);
        break;
      case "half":
        this.score.turn();
        this.clip("shriek", 0.34, 0.9, 0.5, 0, 1.4);
        break;
      case "floor": {
        // The lift is here. One step higher each time.
        const n = BELL[e.floor] ?? 12;
        this.ring("bell", n, 0.62, 0.25, 1);
        this.ring("bell", n - 5, 0.34, 0.72, 1);
        this.tone("sine", 70, 44, 0.5, 0.5, 0, 0.6);
        this.hiss("bandpass", 260, 420, 2, 0.5, 0.3, 0.25, 0.05, 0.5);
        this.broken = e.floor / 8;
        break;
      }
      case "climb":
        this.pluck(0, 0.5, 1800, 0.6);
        this.pluck(7, 0.5, 2200, 0.6, 0.13);
        this.hiss("bandpass", 240, 520, 3, 0.4, 0.3, 0.15, 0, 0.5);
        break;
      case "duel":
        this.clip("shriek", 0.36, 0.7, 0.6, 0, 2);
        for (const n of [-12, -11]) this.s.bowed(n, now, 1.4, 0.16, 700, "sfx", 0.5);
        break;
      case "moult":
        // Dry skin splitting, and something new and wet underneath.
        for (let i = 0; i < 16; i++) {
          this.hiss("bandpass", 1700 + Math.random() * 3200, 1400, 6, 0.03, 0.2 + Math.random() * 0.3, 0.001, 0.15 + Math.pow(i / 16, 0.8) * 1.8 + Math.random() * 0.05, 0.3, Math.random() - 0.5);
        }
        this.clip("stick", 0.5, 0.6, 0.4);
        [0, 7, 12, 14, 19].forEach((n, i) => this.ring("celeste", n + 12, 0.3, 1.9 + i * 0.09, 1));
        break;
      case "freed": {
        // Each takes the next note of her tune up with them.
        const n = TUNE_NOTES[this.freed++ % TUNE_NOTES.length] as number;
        this.clip("snap", 0.3, 1.7, 0.3);
        this.hiss("bandpass", 1200, 4200, 1, 0.5, 0.2, 0.05, 0, 0.6);
        [12, 24, 31, 36].forEach((o, i) => this.ring("box", n + o, 0.34 - i * 0.05, i * 0.09, 1));
        break;
      }
      case "haul":
        // Her weight going on to one set of feet, then the other.
        this.hiss("lowpass", 420, 130, 1, 0.13, 0.17, 0.006, 0, 0.3, e.set ? 0.5 : -0.5);
        this.hiss("bandpass", 880 + e.set * 170, 620, 11, 0.09, 0.1, 0.02, 0.04, 0.4, e.set ? 0.5 : -0.5);
        break;
      case "soar": {
        const semi = e.power >= LINE.FULL ? 12 : Math.round(e.power * 12);
        this.pluck(semi, 0.5 + e.power * 0.5, 1600 + e.power * 6500, 0.6);
        if (e.power > 0.3) this.clip("fling", 0.25 + 0.3 * e.power, 0.9 + e.power * 0.15);
        break;
      }
      case "sink":
        this.clip("bite", 0.4, 0.75, 0.2);
        this.tone("sine", 130, 52, 0.22, 0.7, 0, 0.2);
        this.hiss("lowpass", 1500, 260, 1, 0.12, 0.5, 0.002);
        break;
      case "chew":
        for (let i = 0; i < 3; i++) this.hiss("bandpass", 1500 - i * 330, 480, 4, 0.045, 0.6, 0.002, i * 0.035, 0.1);
        this.tone("sine", 96, 58, 0.1, 0.5, 0, 0.1);
        break;
      case "zip":
        this.pluck(19, 0.5, 7000, 0.4);
        this.hiss("bandpass", 900, 5200, 2.4, 0.16, 0.4, 0.01, 0, 0.25, -e.side * 0.6);
        break;
      case "weave":
        this.pluck(-1, 0.7, 5200, 0.7);
        this.pluck(6, 0.5, 6200, 0.7, 0.02);
        this.ring("box", 30, 0.16, 0.01, 0.6);
        break;
      case "tear":
        this.clip("snap", 0.7, 1.25, 0.3);
        this.hiss("highpass", 5200, 1300, 1, 0.24, 0.45, 0.004, 0, 0.4);
        this.pluck(1, 0.5, 5000, 0.6);
        break;
      case "crush":
        this.tone("sine", 96, 34, 0.35, 0.7, 0, 0.5);
        this.clip("snap", 0.6, 0.6, 0.4);
        for (let i = 0; i < 5; i++) this.hiss("bandpass", 900 + Math.random() * 1900, 600, 6, 0.05, 0.4, 0.002, i * 0.045, 0.4, Math.random() - 0.5);
        break;
      case "lift":
        if (e.on) {
          this.ring("bell", 5, 0.5, 0, 1);
          this.tone("sawtooth", 34, 62, 1.6, 0.2, 0.1, 0.5);
          this.hiss("lowpass", 300, 900, 2, 0.9, 0.6, 0.3, 0.05, 0.6);
        } else {
          this.tone("sawtooth", 70, 26, 1.3, 0.22, 0, 0.6);
          this.hiss("bandpass", 2600, 500, 8, 0.8, 0.22, 0.05, 0, 0.6);
          this.tone("sine", 70, 34, 0.5, 0.7, 1.1, 0.7);
        }
        break;
      case "wake":
        this.clip("shriek", 0.55, 0.85, 0.5, 0, 2.4);
        this.tone("sine", 60, 30, 1.6, 0.7, 0, 0.4);
        break;
      case "wind":
        this.wind(e.attack, sim.weaver.modeLength);
        break;
      case "spit":
        this.hiss("bandpass", 3000, 600, 1.2, 0.14, 0.5, 0.002);
        this.clip("shot", 0.4, 1.3, 0.2, 0.95, 0.5);
        break;
      case "splat":
        this.clip("splat", 0.42);
        break;
      case "drop":
        this.hiss("bandpass", 300, 1700, 1.1, 0.25, 0.6, 0.05);
        break;
      case "land":
        this.tone("sine", 120, 28, 0.6, 1, 0, 0.5);
        this.hiss("lowpass", 1700, 120, 0.7, 0.4, 0.75, 0.001, 0, 0.5);
        break;
      case "yank":
        this.pluck(-12, 1.1, 2400, 0.6);
        if (e.held) this.clip("hiss", 0.5, 0.85, 0.4, 0, 1.2);
        break;
      case "bite":
        this.clip("bite", 0.5, 0.9);
        break;
      case "hurt":
        this.clip(e.by === "thorn" || e.by === "barrier" ? "bite" : "struck", 0.6);
        if (e.by === "barrier" || e.by === "lift") {
          this.ring("bell", -9, 0.55, 0, 0.6);
          this.hiss("bandpass", 1900, 900, 5, 0.09, 0.5, 0.001, 0, 0.3);
        }
        this.tone("sine", 220, 48, 0.4, 0.6, 0, 0.4);
        this.pluck(-1, 0.6, 1500, 0.7, 0.02);
        break;
      case "dead":
        this.clip("snap", 0.8, 0.8, 0.6);
        this.clip("slow", 0.4, 0.9, 0.5, 0, 2.2);
        this.pluck(-13, 0.9, 1200, 0.9, 0.05);
        break;
      case "cut":
        this.pluck(15 + ((sim.stats.cuts * 2) % 5), 0.4, 7000, 0.5);
        this.clip("pop", 0.24, 1.35);
        break;
      case "latch":
        this.clip("stick", 0.6, 1.25);
        this.pluck(7, 0.4, 3200, 0.5);
        break;
      case "burst":
        this.clip("pop", e.fed ? 0.75 : 0.35, e.fed ? 0.9 : 1.1, 0.3);
        this.hiss("lowpass", 2600, 300, 0.8, 0.14, e.fed ? 0.4 : 0.2, 0.001, 0, 0.3);
        break;
      case "shed":
        for (let i = 0; i < 4; i++) this.hiss("bandpass", 2600 - i * 300, 1500, 8, 0.03, 0.34, 0.002, i * 0.055, 0.3);
        break;
      case "slimed":
        this.clip("splat", 0.8, 0.72, 0.2);
        this.clip("stick", 0.7, 0.75);
        break;
      case "wriggle": {
        // Four rising steps to the way out.
        const step = [12, 7, 5, 3, 0, -2, -5][Math.min(6, e.left)] as number;
        this.pluck(step, 0.42, 2600, 0.3);
        this.clip("stick", 0.45, 1.35);
        break;
      }
      case "tore":
        this.clip("snap", 0.7, 1.12, 0.25);
        this.clip("splat", 0.4, 1.3);
        break;
      case "mend":
        [12, 16, 19, 24].forEach((s, i) => this.pluck(s, 0.34, 6000, 0.8, i * 0.07));
        break;
      case "slipping":
        this.clip("death", 0.4, 0.8, 0.6);
        this.tone("sine", 90, 25, 1.4, 0.9, 0, 0.6);
        break;
      case "hanging":
        this.pluck(-12, 1.1, 1500, 1);
        this.tone("sine", 75, 36, 0.8, 0.7, 0, 0.6);
        break;
      case "letgo":
        this.pluck(12, 0.9, 5000, 1);
        this.hiss("bandpass", 1300, 170, 0.9, 2.6, 0.22, 0.1, 0.1, 0.7);
        break;
      case "kept":
        // It does not sound like a mistake. That is the trouble with it.
        for (const n of [-12, 0, 3, 7]) this.s.bowed(n, now, 4.2, 0.12, 900, "sfx", 1.4, 1);
        break;
      default:
        break;
    }
  }

  /** Called every frame, playing or not: keeps the bow on the line and the music a little ahead. */
  frame(sim: Sim, title: boolean, menu: boolean): void {
    const c = this.s?.ctx;
    if (!c || c.state !== "running") return;
    const now = c.currentTime;
    const l = sim.larva;
    const w = sim.weaver;
    const { a, b, o, f, g, og } = this.bow;
    this.shaft.gain.setTargetAtTime(menu ? 0 : 1, now, 0.06);
    this.door.frequency.setTargetAtTime(menu ? 520 : 20000, now, menu ? 0.08 : 0.25);
    this.duck.gain.setTargetAtTime(this.throat.speaking ? 0.55 : 1, now, this.throat.speaking ? 0.08 : 0.35);

    const held = l.state === "cling" && sim.act !== "lost" && !menu;
    const k = held ? l.tension : 0;
    // Rises through the octave and settles on it exactly when the line is full.
    // Past full, in slime or a clear skin, it climbs on to a place no grip could take it.
    const semi = Math.min(12, (k / LINE.FULL) * 12) + (held ? (l.overfill / SLIME.MAX_OVERFILL) * 7 : 0);
    const strain = Math.max(0, l.strainTime / LINE.GRIP_TIME);
    const freq = hz(semi + strain * 0.5 * Math.sin(now * 38));
    for (const osc of [a, b]) osc.frequency.setTargetAtTime(freq, now, 0.02);
    o.frequency.setTargetAtTime(freq * 2, now, 0.02);
    f.frequency.setTargetAtTime(freq * (1.4 + k * 2.6), now, 0.03);
    g.gain.setTargetAtTime(k > 0.05 ? 0.04 + 0.1 * k * k : 0, now, held ? 0.05 : 0.025);
    og.gain.setTargetAtTime(k >= LINE.FULL ? 0.05 + strain * 0.03 : 0, now, 0.03);

    // Air going past, as fast as you are.
    const fast = l.state === "soar" || l.state === "fling" || l.state === "zip" ? Math.min(1, Math.hypot(l.vx, l.vy) / 62) : w.mode === "fall" ? Math.min(0.8, w.modeTime) * Math.max(0, 1 - w.modeTime / 2.6) : 0;
    this.rush.g.gain.setTargetAtTime(fast * fast * 0.5, now, 0.045);
    this.rush.f.frequency.setTargetAtTime(420 + fast * 2100, now, 0.05);

    const near = liftNear(sim);
    this.winch.g.gain.setTargetAtTime(sim.lift ? 0.12 + near * near * 0.26 : 0, now, 0.12);
    this.winch.f.frequency.setTargetAtTime(150 + near * 260, now, 0.1);
    this.winch.o.frequency.setTargetAtTime(38 + near * 14, now, 0.2);
    // Links of chain going over a wheel.
    if (sim.lift && !menu && now > this.links) {
      this.links = now + 0.17 - near * 0.05;
      this.hiss("bandpass", 1500 + Math.random() * 500, 900, 9, 0.05, 0.1 + near * 0.26, 0.002, 0, 0.35, Math.random() - 0.5);
    }

    const lamp = sim.act === "fight" ? sim.lanterns.find((n) => n.id === l.lanternId || !n.roosting) : undefined;
    const carried = lamp !== undefined && l.lanternId === lamp.id;
    this.setBed("wings", lamp ? (carried ? 0.95 : 0.4) : 0, carried ? 1.15 + 0.35 * l.tension : 1, now);
    this.setBed("strain", held && l.slime > 0 && l.tension > 0.9 ? 0.5 + l.overfill : 0, 0.8 + l.overfill * 1.4, now);
    this.setBed("ratchet", w.mode === "reel" && l.slime > 0 ? 0.9 : near * 0.2, w.mode === "reel" ? 1.25 : 0.7, now);

    this.score.frame(sim, title, menu, this.company);
  }
}
