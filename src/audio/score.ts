/**
 * The score, played live a moment ahead of the clock. One tune, a lullaby in D
 * minor eight bars long; each floor has its own instruments and its own way of
 * getting it wrong. Only the last morning plays it in the major and to the end.
 *
 * The beat is hers: twice in each stride she heaves, and the music leans on the
 * heaves, so when your weight slows her down it slows down too.
 */
import type { Sim } from "../sim/sim.ts";
import type { Synth } from "./synth.ts";
import { hz } from "./synth.ts";
import type { Throat } from "./throat.ts";

type Bar = readonly (readonly [beat: number, semi: number])[];
type Chord = readonly [number, number, number];
/** She sang it to all of them. In three; the floors that walk in four stretch the first beat. */
const TUNE: readonly Bar[] = [
  [[0, 7], [2, 8]], [[0, 7], [2, 3]], [[0, 5], [2, 3]], [[0, 2]],
  [[0, 3], [2, 5]], [[0, 7], [1, 12]], [[0, 3], [1, 2], [2, 1]], [[0, 0]]
];
const MORNING: readonly Bar[] = [
  [[0, 7], [2, 9]], [[0, 7], [2, 4]], [[0, 5], [2, 4]], [[0, 2]],
  [[0, 4], [2, 5]], [[0, 7], [1, 12]], [[0, 4], [1, 2], [2, 1]], [[0, 0]]
];
const CHORDS: readonly Chord[] = [[0, 3, 7], [-2, 3, 7], [-4, 0, 5], [-5, 1, 2], [-4, 0, 3], [0, 3, 7], [-5, 1, 4], [0, 3, 7]];
const MORNING_CHORDS: readonly Chord[] = [[0, 4, 7], [-3, 4, 7], [-3, 0, 5], [-5, 1, 2], [-3, 0, 4], [0, 4, 7], [-5, 1, 5], [0, 4, 7]];
/** Kept above 60 Hz: anything lower is lost on a laptop or a phone. */
const ROOTS = [-12, -9, -7, -5, -4, -12, -5, -12] as const;
const MORNING_ROOTS = [-12, -8, -7, -5, -3, -12, -5, -12] as const;
/** The notes the freed go up by: the tune, in order. */
export const TUNE_NOTES: readonly number[] = TUNE.flatMap((b) => b.map(([, s]) => s));

interface Style {
  /** Beats to the bar. */
  meter: 3 | 4;
  /** Beats a second when nobody is hauling. */
  beat: number;
  drone: number;
  wind: number;
  play: (d: Synth, n: Now) => void;
}
/** Where we are, and how much of the band should be playing. */
interface Now {
  t: number;
  /** Seconds to a sixteenth. */
  six: number;
  tick: number;
  bar: number;
  /** 0 a landing, 1 the climb, 2 the duel. */
  heat: number;
  half: boolean;
  /** 0 she is whole, 1 the leg is all but gone. */
  thin: number;
  tune: number | null;
  chord: Chord;
  root: number;
}
type Part = "none" | "sleep" | "run" | "floor" | "hang" | "fall" | "dawn" | "kept";

/** How close the lift is under you, 0 to 1. */
export const liftNear = (sim: Sim): number =>
  sim.lift ? Math.max(0, Math.min(1, 1 - (sim.larva.y - sim.lift.y - 2) / 15)) : 0;

export class Score {
  private s: Synth;
  private throat: Throat;
  private part: Part = "none";
  private floor = -1;
  /** When the next sixteenth falls, and which it is, counted from the start of the part. */
  private next = 0;
  private tick = 0;
  private rate = 1.6;
  /** Beats of silence still to keep. */
  private hold = 0;
  private heat = 0;
  private company = 0;
  private drone: { g: GainNode; f: BiquadFilterNode }[] = [];
  private windG: GainNode;
  private windF: BiquadFilterNode;

  constructor(s: Synth, throat: Throat) {
    this.s = s;
    this.throat = throat;
    const c = s.ctx;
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
      o.connect(f).connect(g).connect(p).connect(s.bus.music.in);
      o.start();
      this.drone.push({ g, f });
    }
    const wind = c.createBufferSource();
    wind.buffer = s.noise;
    wind.loop = true;
    this.windF = c.createBiquadFilter();
    this.windF.type = "bandpass";
    this.windF.frequency.value = 320;
    this.windF.Q.value = 1.4;
    this.windG = c.createGain();
    this.windG.gain.value = 0.02;
    wind.connect(this.windF).connect(this.windG).connect(s.bus.music.in);
    wind.start();
    this.next = c.currentTime + 0.1;
  }

  /** The leg is half gone: everyone stops, and comes back in angrier. */
  turn(): void {
    this.hold = 2;
    const t = this.s.ctx.currentTime;
    for (const n of [-11, -5, 1, 6]) this.s.bowed(n, t, 0.9, 0.055, 1500, "music", 0.02);
    this.s.thump(t, 0.8, 80);
  }

  private wants(sim: Sim): Part {
    const m = sim.weaver.mode;
    if (sim.act === "sleep") return "sleep";
    if (sim.act === "won") return sim.kept ? "kept" : "dawn";
    if (sim.act === "finale") return m === "kept" ? "kept" : m === "hang" ? "hang" : "fall";
    if (sim.act === "lost" || sim.larva.state === "dead") return "none";
    return m === "wake" || m === "shift" || m === "enter" ? "run" : "floor";
  }
  private calm(part: Part, style: Style, heat: number): number {
    if (part === "sleep") return 1.25;
    if (part === "hang") return 0.85;
    if (part === "dawn") return 1.45;
    // She winds it, and it runs down.
    if (part === "kept") return Math.max(0.6, 1.1 - this.tick * 0.001);
    return heat === 0 ? style.beat * 0.7 : style.beat;
  }

  /** Called every frame, playing or not: keeps the notes a little ahead of the clock. */
  frame(sim: Sim, title: boolean, menu: boolean, company: number): void {
    this.company = company;
    const now = this.s.ctx.currentTime;
    const part = this.wants(sim);
    const style = FLOOR_STYLES[sim.floor] as Style;
    const heat = sim.phase === "duel" ? 2 : sim.phase === "climb" ? 1 : 0;

    let want = this.calm(part, style, heat);
    if (!menu && part === "floor" && heat > 0 && sim.scrollV > 1) {
      // Match the rate of her stride, and drift until a beat falls on each heave.
      const heaves = (0.35 + sim.scrollV * 0.095) * 2;
      want = Math.max(style.beat * 0.84, Math.min(style.beat * 1.16, heaves));
      const mine = this.tick / 4 - (this.next - now) * this.rate;
      const off = ((((sim.weaver.stride * 2 - mine) % 1) + 1.5) % 1) - 0.5;
      want *= 1 + off * 0.22;
    }
    want *= 1 + liftNear(sim) * 0.1;
    this.rate += (want - this.rate) * 0.12;

    if (part !== this.part || (part === "floor" && sim.floor !== this.floor)) {
      // Into a duel the beat carries on; anything else starts the tune again.
      const on = this.part === "run" && part === "floor" && heat === 2;
      this.part = part;
      this.floor = sim.floor;
      this.hold = 0;
      this.tick = on ? Math.ceil(this.tick / 4) * 4 : 0;
      if (!on) this.rate = this.calm(part, style, heat);
      this.next = Math.max(on ? this.next : now + 0.06, now + (part === "dawn" ? 0.6 : part === "hang" ? 1.2 : 0.06));
    }
    this.beds(part, style, heat, now);

    // A tab that slept should not wake up with everything it missed.
    if (this.next < now - 0.25) this.next = now + 0.03;
    while (this.next < now + 0.14) {
      if (this.tick % 4 === 0) {
        this.heat = heat;
        if (this.hold > 0) this.hold--;
      }
      if (this.hold <= 0) this.play(sim, style, Math.max(now, this.next), title);
      this.next += 1 / (this.rate * 4);
      this.tick++;
    }
  }

  private beds(part: Part, style: Style, heat: number, now: number): void {
    const level = { none: 0.022, sleep: 0.055, run: 0.12, floor: style.drone * (0.7 + heat * 0.25), hang: 0.05, fall: 0, dawn: 0, kept: 0.06 }[part];
    this.drone.forEach((d, i) => {
      d.g.gain.setTargetAtTime(level * (i ? 0.62 : 1), now, part === "run" || part === "none" ? 0.35 : 1);
      d.f.frequency.setTargetAtTime(part === "floor" ? 230 + heat * 170 : 210, now, 1);
    });
    const wind = part === "floor" ? style.wind : part === "fall" || part === "hang" ? 0.16 : part === "dawn" ? 0.05 : 0.02;
    const gust = 1 + 0.45 * Math.sin(now * 0.7) + 0.25 * Math.sin(now * 1.9 + 1);
    this.windG.gain.setTargetAtTime(wind * gust, now, 0.5);
    this.windF.frequency.setTargetAtTime(330 + 1500 * wind * (0.5 + 0.5 * Math.sin(now * 0.43)), now, 0.4);
  }

  private play(sim: Sim, style: Style, t: number, title: boolean): void {
    const { s, tick, part } = this;
    const six = 1 / (this.rate * 4);
    const meter = part === "floor" || part === "run" ? style.meter : 3;
    const long = meter * 4;
    const bar = Math.floor(tick / long) % 8;
    const at = tick % long;
    const pass = Math.floor(tick / (long * 8));
    const major = part === "dawn";
    const chord = (major ? MORNING_CHORDS : CHORDS)[bar] as Chord;
    const root = (major ? MORNING_ROOTS : ROOTS)[bar] as number;
    let tune: number | null = null;
    if (at % 4 === 0) {
      const beat = at / 4;
      // Four in a bar: the first note is held a beat longer.
      const b = meter === 3 || beat === 0 ? beat : beat === 1 ? -1 : beat - 1;
      tune = ((major ? MORNING : TUNE)[bar] as Bar).find(([x]) => x === b)?.[1] ?? null;
    }

    if (part === "sleep") {
      // A few drops of water, which are the tune with nearly everything left out.
      const k = title ? 0.34 : 0.24;
      const first = TUNE[bar]?.[0]?.[1] ?? 0;
      if (at === 0) s.pluck(first + (bar % 2 ? 0 : 12), k, t, 1900, "music", 1.1);
      if (at === 6 && bar % 4 === 1) s.pluck(19, k * 0.6, t, 1700, "music", 1.2);
    } else if (part === "run") {
      if (tick % 2 === 0) s.pluck([-12, 0, -12, 1][(tick / 2) % 4] as number, 0.3, t, 900 + (tick % 32) * 45, "music", 0.4);
      if (tick % 4 === 0) s.thump(t, 0.5);
    } else if (part === "floor") {
      const leg = sim.weaver.legHp[sim.targetLeg] ?? 0;
      const thin = this.heat === 2 ? 1 - leg / sim.plan.legHp : 0;
      style.play(s, { t, six, tick: at, bar, heat: this.heat, half: sim.mind.enraged && this.heat === 2, thin, tune, chord, root });
      // The lift does not get tired, and neither does this.
      const near = liftNear(sim);
      if (near > 0.15 && (near > 0.6 || tick % 2 === 0)) s.pluck(tick % 8 < 6 ? -12 : -11, 0.12 + near * 0.18, t, 500 + near * 1300, "music", 0.15);
    } else if (part === "hang") {
      // The first line of it, asked over and over, by almost nobody.
      if (tune !== null && bar < 4) s.glass(tune + 12, t, six * 9, 0.17);
      if (at === 0 && bar % 2 === 0) s.bass(-12, t, 0.2, six * 10);
      if (at === 0) s.thump(t, 0.36, 82);
      if (at === 2) s.thump(t, 0.22, 74);
    } else if (part === "dawn") this.dawn({ t, six, tick: at, bar, heat: 0, half: false, thin: 0, tune, chord, root }, pass);
    else if (part === "kept" && bar < 7) {
      // She winds it up again and again, and it never gets to its last note.
      if (tune !== null) {
        s.strike("box", tune + 24, 0.3, t, 5200, "music", 0.8);
        if (pass % 2 === 0) this.throat.sing(tune, t, six * (bar === 3 ? 11 : 7), 0.42);
      }
      if (at === 0) s.bass(root, t, 0.16, six * 12);
      if (at % 4 === 2) s.strike("box", (chord[(at >> 2) % 3] as number) + 12, 0.1, t, 2600, "music", 0.7);
    }
  }

  /** All the way to the end, in the major, with whoever you brought with you. */
  private dawn(n: Now, pass: number): void {
    const { s } = this;
    const { t, six, tick, bar, tune, chord, root } = n;
    const full = pass % 3 === 1;
    if (tune !== null) {
      s.strike("celeste", tune + 24, full ? 0.4 : 0.48, t, 6000, "music", 0.9);
      if (full) {
        s.bowed(tune + 12, t, six * (tick === 0 && bar % 4 !== 3 ? 8 : 5), 0.085, 2600, "music", 0.16, 0.8);
        const friends = Math.min(5, Math.ceil(this.company / 5));
        for (let i = 0; i < friends; i++) this.throat.sing(tune + (i % 2 ? 24 : 12), t + Math.random() * 0.05, six * 6, 0.12, 1.4 + i * 0.06);
      }
    }
    if (tick % 2 === 0 && (pass > 0 || bar > 3)) {
      const i = [0, 1, 2, 1, 2, 1][tick / 2] as number;
      s.pluck((chord[i] as number) + (i === 0 ? 0 : 12), tick === 0 ? 0.42 : 0.26, t, 3000, "music", 0.7);
    }
    if (tick === 0) {
      s.bass(root, t, 0.18, six * 11);
      chord.forEach((c, i) => s.bowed(c, t, six * 12, full ? 0.045 : 0.032, 1100, "music", 0.5, 0.8, i * 0.4 - 0.4));
      if (bar === 7 && full) s.strike("bell", 24, 0.2, t, 5000, "music", 1);
    }
  }
}

const chance = (p: number): boolean => Math.random() < p;
const clack = (d: Synth, t: number, k: number, f: number, pan = 0, q = 9): void =>
  d.puff("bandpass", f, f * 0.8, q, 0.035, k * 2.4, 0.001, t, 0.16, "music", pan);
const broom = (d: Synth, t: number, k: number, dur: number, pan = 0): void =>
  d.puff("bandpass", 2300, 4200, 0.8, dur, k, dur * 0.45, t, 0.25, "music", pan);

/** Eight floors, eight bands. */
const FLOOR_STYLES: readonly Style[] = [
  {
    // Lobby. A celeste that has been playing to nobody, and the lift.
    meter: 4, beat: 1.65, drone: 0.07, wind: 0.02,
    play: (d, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
      if (tune !== null && (heat !== 1 || bar < 4)) d.strike("celeste", tune + 24, heat === 0 ? 0.42 : 0.24 - thin * 0.08, t, 5200, "music", 0.8);
      if (heat === 0) {
        if (tick % 8 === 4) d.pluck(chord[tick > 4 ? 2 : 1], 0.24, t, 1500, "music", 0.9);
        if (tick === 0 && bar % 4 === 3) d.strike("bell", 19, 0.12, t, 3600, "music", 1);
        return;
      }
      if (tick % 2 === 0) {
        const i = [0, 2, 1, 2][(tick / 2) % 4] as number;
        d.pluck((chord[i] as number) + (heat === 2 && tick % 4 === 2 ? 12 : 0), tick % 8 === 0 ? 0.4 : 0.26, t, 1500 + heat * 500, "music", 0.4);
      }
      if (tick % 8 === 0) d.bass(root, t, 0.3, six * 6);
      if (tick % 4 === 0) d.thump(t, heat === 2 ? 0.42 : 0.26);
      if (heat === 2 && thin < 0.8 && tick % 4 === 2) clack(d, t, half ? 0.2 : 0.1, 3400, 0.3);
      if (half && tick % 4 === 3) d.pluck(root + 13, 0.3, t, 1500, "music", 0.3);
    }
  },
  {
    // Linen. A harp, and sheets being folded.
    meter: 4, beat: 1.6, drone: 0.06, wind: 0.025,
    play: (d, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
      if (tick === 0) chord.forEach((c, i) => d.pluck(c + (i === 0 ? 0 : 12), 0.32, t + i * 0.045, 2600, "music", 0.8));
      if (tune !== null && (heat !== 1 || bar % 4 < 2)) d.pluck(tune + 12, 0.34, t + (tick === 0 ? 0.135 : 0), 3000, "music", 0.8);
      if (tick % 8 === 4) broom(d, t, heat === 0 ? 0.05 : 0.11, six * 3, tick === 4 ? -0.4 : 0.4);
      if (heat === 0) return;
      if (tick % 4 === 0) d.thump(t, heat === 2 ? 0.4 : 0.24);
      if (tick === 0 || tick === 6 || tick === 10) d.bass(root + (tick === 10 ? 12 : 0), t, 0.27, six * 3.5);
      if (heat < 2) return;
      if (thin < 0.7 && tick % 4 === 2) d.pluck((chord[(tick >> 2) % 3] as number) + 12, 0.26, t, 1800, "music", 0.4);
      if (half && tick % 2 === 1) broom(d, t, 0.05, six, tick % 4 === 1 ? -0.6 : 0.6);
      if (half && tick === 0 && bar % 2 === 0) d.bowed(root + 13, t, six * 14, 0.04, 900);
    }
  },
  {
    // Kitchens. Pans, a clock, and everybody on tiptoe.
    meter: 4, beat: 1.72, drone: 0.065, wind: 0.02,
    play: (d, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
      if (tick % 4 === 0) clack(d, t, heat === 0 ? 0.13 : 0.16, tick % 8 === 0 ? 1500 : 1150, 0.35, 14);
      if (tune !== null) d.pluck(tune + 12, heat === 0 ? 0.5 : 0.34, t, 1900, "music", heat === 0 ? 0.7 : 0.35);
      if (heat === 0) return;
      // Three, three, two.
      const skip = [0, 3, 6, 8, 11, 14].indexOf(tick);
      if (skip >= 0) d.pluck((chord[skip % 3] as number) + (skip > 2 ? 12 : 0), 0.36, t, 1300 + heat * 300, "music", 0.25);
      if (tick === 0 || tick === 6 || tick === 14) d.bass(tick === 14 ? root + 7 : root, t, 0.3, six * 2.4);
      if (tick % 4 === 0) d.thump(t, heat === 2 ? 0.4 : 0.22);
      if (heat < 2) return;
      if (thin < 0.75 && [2, 5, 10, 13].includes(tick)) d.strike("box", [31, 38, 34, 29][(tick + bar) % 4] as number, 0.09, t, 9000, "music", 0.3, -0.5);
      if (half && tick % 2 === 0) clack(d, t, 0.12, 4200 + (tick % 8) * 260, tick % 4 === 0 ? -0.6 : 0.6, 18);
      if (half && (tick === 4 || tick === 12)) d.pluck(root + 18, 0.34, t, 2000, "music", 0.3);
    }
  },
  {
    // Ballroom. A waltz for people with fewer and fewer feet.
    meter: 3, beat: 2.05, drone: 0.05, wind: 0.02,
    play: (d, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
      // It loses its place as she loses her leg, and it was never quite in tune.
      const lost = (half ? 0.12 : 0) + thin * 0.2;
      const sour = (semi: number): number => semi + (Math.random() - 0.5) * (0.12 + lost);
      const late = tick > 0 ? Math.random() * six * lost * 1.6 : 0;
      if (tune !== null) {
        const long = tick === 0 && bar !== 5 && bar !== 6 ? 7 : 3.6;
        if (heat === 0) d.strike("celeste", sour(tune + 12), 0.26, t, 2600, "music", 1);
        else if (!chance(lost * 0.7)) d.bowed(sour(tune + 12), t + late, six * long, heat === 2 ? 0.075 : 0.05, 2300, "music", 0.07, 0.6);
      }
      if (heat === 0) {
        if (tick === 0) d.pluck(root + 12, 0.22, t, 1200, "music", 1);
        return;
      }
      if (tick === 0) {
        d.bass(root, t, 0.32, six * 6);
        d.thump(t, heat === 2 ? 0.46 : 0.28);
      } else if (tick % 4 === 0 && !chance(lost)) {
        for (const c of chord) d.pluck(sour(c + 12), 0.17, t + late, 2200, "music", 0.4);
        if (heat === 2) clack(d, t + late, 0.12, 2600, 0.3, 4);
      }
      if (heat === 2 && thin < 0.6 && tick % 2 === 0) d.strike("celeste", (chord[(tick / 2) % 3] as number) + 24, 0.08, t, 6000, "music", 0.7);
      if (half && tick === 10) d.pluck(root + 13, 0.34, t, 1400, "music", 0.4);
    }
  },
  {
    // Winter Garden. Wet glass and drips, on a trellis of five.
    meter: 4, beat: 1.75, drone: 0.05, wind: 0.045,
    play: (d, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
      if (tune !== null) d.glass(tune + 12, t, six * (tick === 0 ? 11 : 6), 0.15, 1);
      if (tick % 2 === 1 && chance(heat === 0 ? 0.05 : 0.09)) {
        d.strike("box", (chord[Math.floor(Math.random() * 3)] as number) + 36, 0.08, t, 7000, "music", 1.4, Math.random() * 1.4 - 0.7);
      }
      if (heat === 0) return;
      const vine = [0, 3, 6, 9, 12].indexOf(tick);
      if (vine >= 0) d.pluck((chord[[0, 1, 2, 1, 2][vine] as number] as number) + (vine > 2 ? 12 : 0), vine === 0 ? 0.4 : 0.28, t, 1700 + heat * 400, "music", 0.7);
      if (tick === 0 || (heat === 2 && tick === 9)) d.bass(root, t, 0.3, six * 7);
      if (tick % 4 === 0) d.thump(t, heat === 2 ? 0.42 : 0.2);
      if (heat < 2) return;
      if (thin < 0.7 && tick === 0 && bar % 2 === 0) d.glass(root + 24 + (half ? 6 : 7), t, six * 28, 0.07, 1, 0.5);
      if (half && tick % 3 === 0) d.pluck(root + (tick % 6 === 0 ? 12 : 13), 0.24, t, 1200, "music", 0.3);
      if (tick % 4 === 2) clack(d, t, 0.09, 900, -0.4, 6);
    }
  },
  {
    // Nursery. A music box, someone winding it, and a heart.
    meter: 3, beat: 1.9, drone: 0.045, wind: 0.015,
    play: (d, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
      const flat = heat === 0 ? (bar === 7 ? 0.25 : bar === 6 ? 0.08 : 0) : 0;
      if (tune !== null) d.strike("box", tune + 24 - flat, 0.3, t, 7000, "music", 0.7);
      if (tick % 4 === 2 && heat < 2) d.strike("box", (chord[(tick >> 2) % 3] as number) + 12, 0.11, t, 3800, "music", 0.7);
      if (heat === 0) {
        if (bar === 7 && tick >= 4) clack(d, t, 0.04, 2900 + tick * 60, 0.2, 20);
        return;
      }
      // Lub, dub.
      if (tick === 0) d.thump(t, heat === 2 ? 0.5 : 0.34, 84);
      if (tick === 2) d.thump(t, heat === 2 ? 0.34 : 0.2, 74);
      if (tick === 0) d.bass(root, t, 0.26, six * 8);
      if (heat < 2) return;
      if (tick % 2 === 0) d.pluck((chord[[0, 1, 2, 1, 2, 1][tick / 2] as number] as number) + (half ? 0 : 12), 0.26, t, 1500, "music", 0.35);
      if (tick === 8) d.thump(t, 0.3, 90);
      // Something breathing with it in the dark.
      if (thin < 0.75 && tick === 0) for (const c of [chord[0], chord[2]]) d.bowed(c - (half ? 0 : 12), t, six * 11, 0.045, half ? 1300 : 700, "music", 0.2);
      if (half && tick % 4 === 3) d.strike("box", 37, 0.08, t, 9000, "music", 0.5, 0.6);
    }
  },
  {
    // Loom. The whole room is the instrument.
    meter: 4, beat: 1.92, drone: 0.075, wind: 0.015,
    play: (d, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
      // The shuttle goes over, the reed comes down, the shuttle comes back.
      const over = tick % 8 < 4;
      if (heat === 0) {
        if (tick % 8 === 0) clack(d, t, 0.12, 620, tick ? 0.5 : -0.5, 5);
        if (tune !== null) d.pluck(tune, 0.34, t, 1500, "music", 0.7);
        return;
      }
      const q = tick % 4;
      if (q < 3) clack(d, t, q === 0 ? 0.15 : 0.09, 1500 + q * 330, (over ? 1 : -1) * (q * 0.4 - 0.5), 7);
      else clack(d, t, 0.2, 520, 0, 3);
      if (q === 0) d.thump(t, heat === 2 ? 0.44 : 0.3);
      const warp = [0, 0, 12, 0, 7, 0, 12, 0][tick % 8] as number;
      if (heat === 2 || tick % 2 === 0) d.pluck(root + 12 + warp, q === 0 ? 0.34 : 0.2, t, 1300 + heat * 350 + (half ? 500 : 0), "music", 0.25);
      if (tick % 8 === 0) d.bass(root, t, 0.28, six * 6);
      if (tune !== null && (heat === 2 ? thin < 0.85 : bar >= 4)) d.bowed(tune + (half ? 12 : 0), t, six * (tick === 0 ? 10 : 4), 0.07, 1500, "music", 0.08, 0.5);
      if (half && [1, 6, 9, 14].includes(tick)) clack(d, t, 0.18, 3600, over ? 0.7 : -0.7, 12);
      if (half && tick === 12 && bar % 2 === 1) for (const c of chord) d.pluck(c + 13, 0.2, t, 2600, "music", 0.4);
    }
  },
  {
    // Roof. Wind, one string, and her.
    meter: 4, beat: 2.1, drone: 0.035, wind: 0.17,
    play: (d, { t, six, tick, bar, heat, half, thin, tune, root }) => {
      const first = (TUNE[bar]?.[0]?.[1] ?? 0) + 12;
      if (heat === 0) {
        if (tick === 0 && bar % 2 === 0) d.bowed(first, t, six * 20, 0.05, 1700, "music", 0.7, 1);
        return;
      }
      if (tick === 0) d.thump(t, 0.44, 86);
      if (tick === 8) d.thump(t, heat === 2 ? 0.4 : 0.24, 78);
      if (heat === 1) {
        if (tick !== 0) return;
        d.bowed(first, t, six * 14, 0.065, 2000, "music", 0.3, 0.9);
        d.bass(root, t, 0.2, six * 12);
        return;
      }
      if (tune !== null) d.bowed(tune + 12, t, six * (tick === 0 ? 10 : 4), 0.09, 2600, "music", 0.08, 0.8);
      // Under the last of it there is hardly a band left at all.
      if (thin > 0.85) return;
      if (tick % 2 === 0) d.bowed(root + 12 + (half && tick % 8 === 6 ? 1 : 0), t, six * 1.5, 0.05, 900 + thin * 500, "music", 0.02, 0.2);
      if (tick % 4 === 0) d.bass(root, t, 0.24, six * 3);
      if (!half) return;
      if (tick % 4 === 2) d.thump(t, 0.3, 104);
      if (tick % 2 === 1) clack(d, t, 0.08, 5200, tick % 4 === 1 ? -0.5 : 0.5, 3);
    }
  }
];
