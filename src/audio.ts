/**
 * Sound. The line is the lead instrument: its pitch is its tension, and it lands
 * exactly on the octave when it is full, so the fight can be played by ear.
 * Everything else (drone, plucked ostinato, heartbeat) is in D minor around it.
 */
import type { Sim } from "./sim/sim.ts";
import type { Attack, SimEvent } from "./sim/types.ts";
import { LINE, SLIME } from "./sim/tuning.ts";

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

const hz = (semi: number): number => 146.832 * Math.pow(2, semi / 12);
/** Semitones from D3. */
const RIFF: readonly (readonly (number | null)[])[] = [
  // asleep: a few drops of water
  [12, null, null, null, null, null, null, null, 19, null, null, null, null, null, 15, null],
  // the climb
  [0, null, null, 7, null, null, 3, null, 2, null, null, 7, null, null, -2, null],
  // the brood
  [0, 7, 12, 7, 3, 7, 12, 7, 2, 7, 10, 7, -2, 5, 10, 5],
  // the frenzy
  [0, 12, 1, 12, 3, 12, 1, 12, 0, 13, 1, 13, 6, 12, 3, 12]
];
/** Kept above 60 Hz: anything lower is lost on a laptop or a phone. */
const BASS: readonly (readonly number[])[] = [[], [-12, -12, -16, -14], [-12, -9, -14, -16], [-12, -12, -11, -11]];
const BPM = [44, 84, 104, 132] as const;
const DAWN: readonly number[] = [0, 4, 7, 12, 14, 16, 19, 24];

export class Audio {
  muted = false;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private room!: GainNode;
  private clips = new Map<Clip, AudioBuffer>();
  private beds = new Map<Clip, { g: GainNode; s: AudioBufferSourceNode }>();
  private string!: AudioBuffer;
  private noise!: AudioBuffer;
  private drone: { g: GainNode; f: BiquadFilterNode }[] = [];
  private bow: { a: OscillatorNode; b: OscillatorNode; o: OscillatorNode; f: BiquadFilterNode; g: GainNode; og: GainNode } | null = null;
  private next = 0;
  private step = 0;
  private part = -1;
  private dawnAt = 0;

  /** Browsers only allow sound after a gesture; call from every one. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended" && !document.hidden) void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext({ latencyHint: "interactive" });
    } catch {
      return;
    }
    this.build(this.ctx);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03);
  }
  suspend(): void {
    if (this.ctx?.state === "running") void this.ctx.suspend();
  }
  resume(): void {
    if (this.ctx?.state === "suspended") void this.ctx.resume();
  }

  private build(c: AudioContext): void {
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.18;
    this.out = c.createGain();
    this.out.gain.value = this.muted ? 0 : 0.9;
    // Trim the inaudible bottom, then round off whatever the limiter lets through.
    const cut = c.createBiquadFilter();
    cut.type = "highpass";
    cut.frequency.value = 42;
    const soft = c.createWaveShaper();
    const curve = new Float32Array(1025);
    for (let i = 0; i < curve.length; i++) {
      const v = (i / 512 - 1) * 1.6;
      curve[i] = Math.tanh(v) * 0.92;
    }
    soft.curve = curve;
    const trim = c.createGain();
    trim.gain.value = 0.625;
    limiter.connect(cut).connect(trim).connect(soft).connect(this.out).connect(c.destination);
    this.music = c.createGain();
    this.music.gain.value = 0.62;
    this.music.connect(limiter);
    this.sfx = c.createGain();
    this.sfx.gain.value = 0.9;
    this.sfx.connect(limiter);

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    // A tall brick shaft: long, dark tail.
    const len = Math.floor(c.sampleRate * 2.8);
    const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const u = i / len;
        const k = 0.5 - 0.42 * u;
        lp += ((Math.random() * 2 - 1) * Math.pow(1 - u, 2.6) - lp) * k;
        d[i] = lp;
      }
    }
    const conv = c.createConvolver();
    conv.buffer = ir;
    this.room = c.createGain();
    this.room.gain.value = 0.5;
    this.room.connect(conv).connect(limiter);

    this.string = this.pluckString(c);

    for (const [semi, pan, type] of [[-12, 0, "triangle"], [-11.94, -0.5, "sawtooth"], [-5, 0.5, "sawtooth"]] as const) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = hz(semi);
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 130;
      const g = c.createGain();
      g.gain.value = 0;
      const p = c.createStereoPanner();
      p.pan.value = pan;
      o.connect(f).connect(g).connect(p).connect(this.music);
      o.start();
      this.drone.push({ g, f });
    }
    const wind = c.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const wf = c.createBiquadFilter();
    wf.type = "bandpass";
    wf.frequency.value = 320;
    wf.Q.value = 1.4;
    const wg = c.createGain();
    wg.gain.value = 0.02;
    wind.connect(wf).connect(wg).connect(this.music);
    wind.start();

    const a = c.createOscillator();
    const b = c.createOscillator();
    const o = c.createOscillator();
    a.type = b.type = "sawtooth";
    o.type = "sine";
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
    for (const n of [g, og]) {
      n.connect(this.sfx);
      n.connect(this.room);
    }
    a.start();
    b.start();
    o.start();
    this.bow = { a, b, o, f, g, og };
    this.next = c.currentTime + 0.1;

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

  private bed(c: AudioContext, name: Clip, buf: AudioBuffer): void {
    const s = c.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(g).connect(this.sfx);
    s.start(0, Math.random() * buf.duration);
    this.beds.set(name, { g, s });
  }
  private setBed(name: (typeof BEDS)[number], gain: number, rate: number, now: number): void {
    const b = this.beds.get(name);
    if (!b) return;
    b.g.gain.setTargetAtTime(gain, now, gain > 0 ? 0.08 : 0.05);
    b.s.playbackRate.setTargetAtTime(rate, now, 0.05);
  }

  /** One plucked gut string (Karplus-Strong), rendered once and re-pitched. */
  private pluckString(c: AudioContext): AudioBuffer {
    const sr = c.sampleRate;
    const buf = c.createBuffer(1, Math.floor(sr * 2.4), sr);
    const d = buf.getChannelData(0);
    const n = Math.round(sr / hz(0));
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

  private env(at: number, peak: number, attack: number, decay: number, wet = 0): GainNode {
    const c = this.ctx as AudioContext;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(this.sfx);
    if (wet > 0) {
      const w = c.createGain();
      w.gain.value = wet;
      g.connect(w).connect(this.room);
    }
    return g;
  }
  private tone(type: OscillatorType, from: number, to: number, dur: number, peak: number, at = 0, wet = 0.2): void {
    const c = this.ctx as AudioContext;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    o.connect(this.env(t, peak, 0.004, dur, wet));
    o.start(t);
    o.stop(t + dur + 0.1);
  }
  private hush(type: BiquadFilterType, from: number, to: number, q: number, dur: number, peak: number, attack = 0.004, at = 0, wet = 0.2): void {
    const c = this.ctx as AudioContext;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + attack + dur);
    s.connect(f).connect(this.env(t, peak, attack, dur, wet));
    s.start(t, Math.random());
    s.stop(t + attack + dur + 0.1);
  }
  private pluck(semi: number, peak: number, at: number, bright: number, bus: "music" | "sfx", wet = 0.5): void {
    const c = this.ctx as AudioContext;
    const s = c.createBufferSource();
    s.buffer = this.string;
    s.playbackRate.value = Math.pow(2, semi / 12);
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = bright;
    const g = c.createGain();
    g.gain.value = peak;
    s.connect(f).connect(g);
    g.connect(bus === "music" ? this.music : this.sfx);
    const w = c.createGain();
    w.gain.value = wet;
    g.connect(w).connect(this.room);
    s.start(at);
  }
  private clip(name: Clip, gain: number, rate = 1, wet = 0.15, offset = 0, dur?: number): void {
    const c = this.ctx;
    const b = this.clips.get(name);
    if (!c || !b) return;
    const s = c.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    const g = c.createGain();
    g.gain.value = gain;
    s.connect(g);
    g.connect(this.sfx);
    const w = c.createGain();
    w.gain.value = wet;
    g.connect(w).connect(this.room);
    if (dur !== undefined) {
      g.gain.setValueAtTime(gain, c.currentTime + dur * 0.7);
      g.gain.linearRampToValueAtTime(0, c.currentTime + dur);
      s.start(0, offset, dur * rate * 1.1);
    } else s.start(0, offset);
  }

  private wind(kind: Attack, dur: number): void {
    // Three attacks, three unmistakable sounds, each peaking as it lands.
    if (kind === "spit") {
      this.hush("bandpass", 500, 5200, 5, 0.06, 0.34, dur, 0, 0.3);
      this.clip("hiss", 0.28, 1.25, 0.3, 0, dur);
    } else if (kind === "drop") {
      let t = 0;
      let gap = 0.13;
      while (t < dur - 0.03) {
        this.hush("bandpass", 2100 + Math.random() * 900, 1500, 7, 0.035, 0.5, 0.002, t, 0.25);
        t += gap;
        gap = Math.max(0.034, gap * 0.88);
      }
      this.tone("sine", 46, 82, dur, 0.34, 0, 0.1);
    } else {
      this.tone("sawtooth", 58, 116, dur * 1.05, 0.1, 0, 0.6);
      for (let i = 0; i < 7; i++) this.hush("bandpass", 420 + i * 90, 300, 9, 0.09, 0.42, 0.003, (i / 7) * dur, 0.35);
    }
  }

  on(e: SimEvent, sim: Sim): void {
    const c = this.ctx;
    if (!c) return;
    switch (e.k) {
      case "cling":
        this.clip("stick", 0.9);
        this.hush("lowpass", 900, 200, 0.7, 0.07, 0.3, 0.002, 0, 0.1);
        break;
      case "full":
        this.pluck(12, 0.5, c.currentTime, 6000, "sfx", 0.6);
        break;
      case "slip":
        this.clip("snap", 0.4, 1.3);
        this.hush("bandpass", 1800, 500, 2, 0.22, 0.3);
        break;
      case "leap":
        this.hush("bandpass", 700, 1500, 1.2, 0.12, 0.16);
        break;
      case "fling": {
        const semi = e.power >= LINE.FULL ? 12 : Math.round(e.power * 12);
        this.pluck(semi, 0.55 + e.power * 0.55, c.currentTime, 1600 + e.power * 6500, "sfx", 0.5);
        if (e.power > 0.3) this.clip("fling", 0.3 + 0.35 * e.power, 0.95 + e.power * 0.15);
        this.hush("bandpass", 500, 2400 * (0.4 + e.power), 1, 0.26, 0.24 * e.power, 0.03);
        break;
      }
      case "hit":
        if (e.damage === 0) {
          this.hush("lowpass", 700, 200, 0.7, 0.08, 0.3);
          break;
        }
        this.tone("sine", 170, 38, 0.34, 0.85 + e.damage * 0.06, 0, 0.3);
        this.hush("lowpass", 5200, 260, 0.8, 0.16, 0.55, 0.001, 0, 0.35);
        this.clip("hit", 0.36 + e.damage * 0.06, 1.05);
        if (e.damage >= 3) this.clip("shriek", 0.3, 1.1, 0.4, 0, 1.6);
        break;
      case "leg":
        this.clip("snap", 0.75, 0.72, 0.4);
        this.hush("highpass", 1400, 3800, 1, 0.12, 0.5, 0.001, 0.02, 0.5);
        this.tone("triangle", 330, 70, 0.3, 0.35, 0.02, 0.5);
        break;
      case "wake":
        this.clip("shriek", 0.55, 0.85, 0.5, 0, 2.4);
        this.tone("sine", 60, 30, 1.6, 0.7, 0, 0.4);
        break;
      case "wind":
        this.wind(e.attack, sim.weaver.dur);
        break;
      case "spit":
        this.hush("bandpass", 3000, 600, 1.2, 0.14, 0.5, 0.002);
        this.clip("shot", 0.4, 1.3, 0.2, 0.95, 0.5);
        break;
      case "splat":
        this.clip("splat", 0.42);
        break;
      case "drop":
        this.hush("bandpass", 300, 1700, 1.1, 0.25, 0.6, 0.05);
        break;
      case "land":
        this.tone("sine", 120, 28, 0.6, 1, 0, 0.5);
        this.hush("lowpass", 1700, 120, 0.7, 0.4, 0.75, 0.001, 0, 0.5);
        break;
      case "yank":
        this.pluck(-12, 1.1, c.currentTime, 2400, "sfx", 0.6);
        if (e.held) this.clip("hiss", 0.5, 0.85, 0.4, 0, 1.2);
        break;
      case "bite":
        this.clip("bite", 0.5, 0.9);
        break;
      case "hurt":
        this.clip(e.by === "thorn" ? "bite" : "struck", 0.6);
        this.tone("sine", 220, 48, 0.4, 0.6, 0, 0.4);
        this.pluck(-1, 0.6, c.currentTime + 0.02, 1500, "sfx", 0.7);
        break;
      case "dead":
        this.clip("snap", 0.8, 0.8, 0.6);
        this.clip("slow", 0.4, 0.9, 0.5, 0, 2.2);
        this.pluck(-13, 0.9, c.currentTime + 0.05, 1200, "sfx", 0.9);
        break;
      case "cut":
        this.pluck(15 + ((sim.stats.cuts * 2) % 5), 0.4, c.currentTime, 7000, "sfx", 0.5);
        this.clip("pop", 0.24, 1.35);
        break;
      case "latch":
        this.clip("stick", 0.6, 1.25);
        this.pluck(7, 0.4, c.currentTime, 3200, "sfx", 0.5);
        break;
      case "burst":
        this.clip("pop", e.fed ? 0.75 : 0.35, e.fed ? 0.9 : 1.1, 0.3);
        this.hush("lowpass", 2600, 300, 0.8, 0.14, e.fed ? 0.4 : 0.2, 0.001, 0, 0.3);
        break;
      case "shed":
        for (let i = 0; i < 4; i++) this.hush("bandpass", 2600 - i * 300, 1500, 8, 0.03, 0.34, 0.002, i * 0.055, 0.3);
        break;
      case "gummed":
        this.clip("splat", 0.8, 0.72, 0.2);
        this.clip("stick", 0.7, 0.75);
        break;
      case "wriggle": {
        // Four rising steps to the way out.
        const step = [12, 7, 5, 3, 0, -2, -5][Math.min(6, e.left)] as number;
        this.pluck(step, 0.42, c.currentTime, 2600, "sfx", 0.3);
        this.clip("stick", 0.45, 1.35);
        break;
      }
      case "tore":
        this.clip("snap", 0.7, 1.12, 0.25);
        this.clip("splat", 0.4, 1.3);
        break;
      case "mend":
        [12, 16, 19, 24].forEach((s, i) => this.pluck(s, 0.34, c.currentTime + i * 0.07, 6000, "sfx", 0.8));
        break;
      case "leg":
        if (sim.scene !== "fight") break;
        this.clip("shriek", 0.42, 0.75, 0.5, 0, 2.6);
        this.tone("sine", 52, 27, 1.8, 0.8, 0, 0.5);
        break;
      case "slipping":
        this.clip("death", 0.4, 0.8, 0.6);
        this.tone("sine", 90, 25, 1.4, 0.9, 0, 0.6);
        break;
      case "hanging":
        this.pluck(-12, 1.1, c.currentTime, 1500, "sfx", 1);
        this.tone("sine", 75, 36, 0.8, 0.7, 0, 0.6);
        break;
      case "letgo":
        this.pluck(12, 0.9, c.currentTime, 5000, "sfx", 1);
        this.hush("bandpass", 1300, 170, 0.9, 2.6, 0.22, 0.1, 0.1, 0.7);
        break;
      case "won":
        this.dawnAt = c.currentTime + 0.35;
        break;
      default:
        break;
    }
  }

  /** Called every frame: keeps the bow on the line and the music a little ahead. */
  frame(sim: Sim, title: boolean): void {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.bow) return;
    const now = c.currentTime;
    const l = sim.larva;
    const w = sim.weaver;
    const { a, b, o, f, g, og } = this.bow;
    const held = l.state === "cling" && sim.scene !== "lost";
    const k = held ? l.tension : 0;
    // Rises through the octave and settles on it exactly when the line is full.
    // Glued, it climbs on past the octave to a place no grip could take it.
    const semi = Math.min(12, (k / LINE.FULL) * 12) + (held ? (l.extra / SLIME.EXTRA) * 7 : 0);
    const strain = Math.max(0, l.over / LINE.HOLD);
    const wob = strain * 0.5 * Math.sin(now * 38);
    const freq = hz(semi + wob);
    for (const osc of [a, b]) osc.frequency.setTargetAtTime(freq, now, 0.02);
    o.frequency.setTargetAtTime(freq * 2, now, 0.02);
    f.frequency.setTargetAtTime(freq * (1.4 + k * 2.6), now, 0.03);
    g.gain.setTargetAtTime(k > 0.05 ? 0.04 + 0.1 * k * k : 0, now, held ? 0.05 : 0.025);
    og.gain.setTargetAtTime(k >= LINE.FULL ? 0.05 + strain * 0.03 : 0, now, 0.03);

    const lamp = sim.scene === "fight" ? sim.lanterns[0] : undefined;
    const carried = lamp !== undefined && l.on === lamp.id;
    this.setBed("wings", lamp ? (carried ? 0.95 : 0.4) : 0, carried ? 1.15 + 0.35 * l.tension : 1, now);
    this.setBed("strain", held && l.gum > 0 && l.tension > 0.9 ? 0.5 + l.extra : 0, 0.8 + l.extra * 1.4, now);
    this.setBed("ratchet", w.mode === "reel" && l.gum > 0 ? 0.9 : 0, 1.25, now);

    const part =
      sim.scene === "sleep" ? 0
      : sim.scene === "fight" && l.state !== "dead" ? (w.mode === "wake" || w.mode === "shift" ? -2 : 1 + Math.min(2, Math.floor(sim.floor / 3)))
      : -1;
    if (part !== this.part) {
      this.part = part;
      this.step = 0;
      this.next = now + 0.05;
      const level = part === 0 ? 0.055 : part > 0 ? 0.06 + part * 0.014 : part === -2 ? 0.12 : 0.022;
      this.drone.forEach((d, i) => {
        d.g.gain.setTargetAtTime(level * (i ? 0.62 : 1), now, part < 0 ? 0.35 : 1);
        d.f.frequency.setTargetAtTime(210 + Math.max(0, part) * 150, now, 1);
      });
    }
    if (part >= 0) {
      const riff = RIFF[part] as readonly (number | null)[];
      const beat = 60 / (BPM[part] as number) / (part === 1 ? 2 : part === 0 ? 1 : 4);
      while (this.next < now + 0.14) {
        const t = Math.max(now, this.next);
        const i = this.step % 16;
        const n = riff[i];
        if (n !== null && n !== undefined) {
          const quiet = part === 0 ? (title ? 0.34 : 0.24) : i % 4 === 0 ? 0.42 : 0.28;
          this.pluck(n, quiet, t, part === 0 ? 1900 : 900 + part * 500 + (i % 4 === 0 ? 700 : 0), "music", part === 0 ? 1.1 : 0.4);
        }
        if (part > 0 && i % 4 === 0) {
          const root = (BASS[part] as readonly number[])[Math.floor(this.step / 16) % 4] as number;
          this.bass(root, t, i % 8 === 0 ? 0.3 : 0.18, beat * 3.4);
          if (i % 8 === 0) this.thump(t, 0.42);
        }
        if (part === 3 && i % 2 === 1) this.tick(t, 0.05);
        this.next += beat;
        this.step++;
      }
    }
    if (this.dawnAt && now > this.dawnAt) {
      DAWN.forEach((s, i) => this.pluck(s, 0.36, now + i * 0.26, 3600, "music", 1.1));
      this.pad([-12, 0, 4, 7, 14], now, 8);
      this.dawnAt = 0;
    }
  }

  private bass(semi: number, t: number, peak: number, dur: number): void {
    const c = this.ctx as AudioContext;
    const o = c.createOscillator();
    o.type = "triangle";
    o.frequency.value = hz(semi);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  private thump(t: number, peak: number): void {
    const c = this.ctx as AudioContext;
    const o = c.createOscillator();
    o.frequency.setValueAtTime(92, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.12);
    const g = c.createGain();
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 0.3);
  }
  private tick(t: number, peak: number): void {
    const c = this.ctx as AudioContext;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 6500;
    const g = c.createGain();
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.045);
    s.connect(f).connect(g).connect(this.music);
    s.start(t, Math.random(), 0.06);
  }
  private pad(chord: readonly number[], t: number, dur: number): void {
    const c = this.ctx as AudioContext;
    for (const s of chord) {
      const o = c.createOscillator();
      o.type = "triangle";
      o.frequency.value = hz(s);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 1.6);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.music);
      g.connect(this.room);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
  }
}
