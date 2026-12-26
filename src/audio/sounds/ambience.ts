/** What the shaft sounds like for as long as something lasts. All of it runs all the time, and is turned up when there is a reason for it. */
import { liftNearness } from "../../sim/hazards/lift.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Desk } from "../desk.ts";
import { windOf } from "./nerves.ts";
import type { Clip } from "./clips.ts";
import type { Sounds } from "./sounds.ts";

interface Loop {
  f: BiquadFilterNode;
  g: GainNode;
}

/** Recordings that run underneath. */
const BEDS = ["wings", "strain", "ratchet"] as const satisfies readonly Clip[];
type Bed = (typeof BEDS)[number];
const isBed = (name: Clip): name is Bed => (BEDS as readonly Clip[]).includes(name);

export class Ambience {
  private readonly desk: Desk;
  private readonly sounds: Sounds;
  /** Everything here goes through this, and is stopped while the menu is open. */
  private readonly out: GainNode;
  /** Air going past, as fast as you are. */
  private rush!: Loop;
  /** The lift's winding gear, a long way off. */
  private winch!: Loop & { chain: OscillatorNode };
  private readonly beds = new Map<Bed, { g: GainNode; s: AudioBufferSourceNode }>();
  /** When the next link of chain goes over its wheel. */
  private nextLink = 0;

  constructor(desk: Desk, sounds: Sounds) {
    this.desk = desk;
    this.sounds = sounds;
    this.out = desk.ctx.createGain();
    desk.send(this.out, "sfx", 0.25);
  }

  start(): void {
    const c = this.desk.ctx;
    this.rush = this.loop("bandpass", 600, 0.7);
    const winch = this.loop("lowpass", 170, 1.2);
    const chain = c.createOscillator();
    chain.type = "sawtooth";
    chain.frequency.value = 46;
    const wobble = c.createGain();
    wobble.gain.value = 0.13;
    chain.connect(wobble).connect(winch.f);
    chain.start();
    this.winch = { chain, ...winch };
  }

  hush(on: boolean, now: number): void {
    this.out.gain.setTargetAtTime(on ? 0 : 1, now, 0.06);
  }

  /** `held` is whether you have hold of a wall. */
  update(sim: Sim, held: boolean, menu: boolean, now: number): void {
    const { larva: l, weaver: w } = sim;
    const fast = airspeed(sim);
    this.rush.g.gain.setTargetAtTime(fast * fast * 0.5, now, 0.045);
    this.rush.f.frequency.setTargetAtTime(420 + fast * 2100, now, 0.05);

    const near = liftNearness(sim);
    const hung = sim.lift !== null && sim.phase === "duel";
    this.winch.g.gain.setTargetAtTime(sim.lift && !hung ? 0.12 + near * near * 0.26 : 0, now, 0.12);
    this.winch.f.frequency.setTargetAtTime(150 + near * 260, now, 0.1);
    this.winch.chain.frequency.setTargetAtTime(38 + near * 14, now, 0.2);
    if (sim.lift && !hung && !menu && now > this.nextLink) {
      this.nextLink = now + 0.17 - near * 0.05;
      this.sounds.hiss("bandpass", 1500 + Math.random() * 500, 900, 9, 0.05, 0.1 + near * 0.26, { attack: 0.002, wet: 0.35, pan: Math.random() - 0.5 });
    }

    const lamp = sim.act === "fight" ? sim.lanterns.find((n) => n.id === l.lanternId || !n.roosting) : undefined;
    const carried = lamp !== undefined && l.lanternId === lamp.id;
    const reeling = w.mode === "reel";
    this.setBed("wings", lamp ? (carried ? 0.95 : 0.4) : 0, carried ? 1.15 + 0.35 * l.tension : 1, now);
    this.setBed("strain", held && l.slime > 0 && l.tension > 0.9 ? 0.5 + l.overfill : 0, 0.8 + l.overfill * 1.4, now);
    this.setBed("ratchet", reeling && l.slime > 0 ? 0.9 : near * 0.2, reeling ? 1.25 : 0.7, now);
  }

  /** A recording has arrived. If it is one of ours, it starts now, silently. */
  add(name: Clip, sound: AudioBuffer): void {
    if (!isBed(name)) return;
    const c = this.desk.ctx;
    const s = c.createBufferSource();
    s.buffer = sound;
    s.loop = true;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(g).connect(this.out);
    s.start(0, Math.random() * sound.duration);
    this.beds.set(name, { g, s });
  }
  private setBed(name: Bed, gain: number, rate: number, now: number): void {
    const b = this.beds.get(name);
    if (!b) return;
    b.g.gain.setTargetAtTime(gain, now, gain > 0 ? 0.08 : 0.05);
    b.s.playbackRate.setTargetAtTime(rate, now, 0.05);
  }

  /** Noise that never stops. */
  private loop(type: BiquadFilterType, freq: number, q: number): Loop {
    const c = this.desk.ctx;
    const s = c.createBufferSource();
    s.buffer = this.desk.noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(f).connect(g).connect(this.out);
    s.start(0, Math.random());
    return { f, g };
  }
}

/** How fast somebody is going through the air, 0 to 1: you in flight, or her at the last. */
function airspeed(sim: Sim): number {
  const { larva: l, weaver: w, phase } = sim;
  if (phase === "fall") return windOf(sim);
  if (l.state === "soar" || l.state === "fling" || l.state === "zip") return Math.min(1, Math.hypot(l.vx, l.vy) / 62);
  return w.mode === "fall" ? Math.min(0.8, w.modeTime) * Math.max(0, 1 - w.modeTime / 2.6) : 0;
}
