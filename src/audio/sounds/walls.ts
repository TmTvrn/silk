/**
 * What you hear through the walls, if you listen: small feet, somebody
 * knocking to be let out, and whatever each floor still does at night. Never
 * loud, never twice in the same place, and never while she is talking.
 */
import type { Sim } from "../../sim/sim.ts";
import type { Sounds } from "./sounds.ts";

type Noise = (s: Sounds, pan: number) => void;

const some = (from: number, to: number): number => from + Math.random() * (to - from);

/** A few steps; a stop, to listen for you; a few more, further along. */
const feet: Noise = (s, pan) => {
  let after = 0;
  const way = pan > 0 ? -1 : 1;
  for (let i = 0; i < 16; i++) {
    after += i === 7 ? some(0.3, 0.6) : some(0.035, 0.065);
    s.hiss("bandpass", some(2600, 4400), 1900, 7, 0.02, some(0.16, 0.3), { attack: 0.001, after, wet: 0.55, pan: pan + way * i * 0.05 });
  }
};
/** Three knocks, from inside something soft. Then three more, not so hard. */
const knocks: Noise = (s, pan) => {
  for (let i = 0; i < 6; i++) {
    const after = i * 0.36 + (i > 2 ? 0.9 : 0);
    const k = i > 2 ? 0.55 : 1;
    s.tone("sine", 128, 58, 0.11, 0.11 * k, { after, wet: 0.65 });
    s.hiss("lowpass", 520, 160, 1, 0.07, 0.17 * k, { attack: 0.002, after, wet: 0.65, pan });
  }
};
/** Something being dragged a little way. */
const drag: Noise = (s, pan) => {
  for (let i = 0; i < 3; i++) s.hiss("bandpass", 300, some(430, 620), 2.5, 0.5, 0.18, { attack: 0.18, after: i * 0.85, wet: 0.6, pan });
};
const pans: Noise = (s, pan) => {
  s.ring("celeste", some(9, 15), 0.05, { wet: 1, pan });
  s.hiss("bandpass", 3400, 2600, 22, 0.35, 0.08, { attack: 0.001, wet: 0.8, pan });
};
/** The band, a long way off, going round the same three notes. */
const waltz: Noise = (s, pan) => {
  [0, 7, 7, 3, 10, 10].forEach((n, i) => s.ring("box", n + 12, i % 3 ? 0.035 : 0.06, { after: i * 0.42, wet: 1, pan }));
};
/** Claws on glass. */
const scratch: Noise = (s, pan) => {
  for (let i = 0; i < 4; i++) s.hiss("bandpass", some(4200, 5200), 6200, 20, 0.16, 0.24, { attack: 0.03, after: i * 0.24, wet: 0.6, pan });
};
/** A whole room of them, asleep. */
const breaths: Noise = (s, pan) => {
  for (let i = 0; i < 3; i++) {
    s.hiss("bandpass", 420, 760, 1.4, 0.9, 0.17, { attack: 0.5, after: i * 2, wet: 0.7, pan });
    s.hiss("bandpass", 700, 340, 1.4, 1, 0.14, { attack: 0.2, after: i * 2 + 1, wet: 0.7, pan });
  }
};
/** The shuttle goes over, and the beam comes down. */
const loom: Noise = (s, pan) => {
  for (let i = 0; i < 4; i++) {
    s.hiss("bandpass", 1500, 1000, 5, 0.12, 0.08, { attack: 0.02, after: i * 0.62, wet: 0.6, pan: i % 2 ? pan : -pan });
    s.tone("triangle", 150, 88, 0.09, 0.1, { after: i * 0.62 + 0.2, wet: 0.6 });
  }
};

/** What each floor is up to, likeliest first. Nothing lives on the Roof. */
const FLOORS: readonly (readonly Noise[])[] = [
  [feet, drag], [feet, knocks, feet], [knocks, pans, feet], [waltz, feet, knocks], [scratch, feet], [drag, scratch, knocks], [breaths, feet], [loom, loom, feet], []
];

export class Walls {
  private readonly sounds: Sounds;
  private next = 0;

  constructor(sounds: Sounds) {
    this.sounds = sounds;
  }

  /** `quiet` is whether there is anything else to listen to. */
  update(sim: Sim, quiet: boolean, now: number): void {
    if (this.next === 0 || !quiet) this.next = Math.max(this.next, now + some(2, 5));
    if (now < this.next || sim.act !== "fight") return;
    const noises = FLOORS[sim.floor] ?? [];
    // Less of it while she is there. They know when to be good.
    this.next = now + some(5, 11) * (sim.phase === "duel" ? 2.2 : 1);
    if (noises.length === 0) return;
    const noise = noises[Math.floor(Math.random() ** 1.4 * noises.length)] as Noise;
    noise(this.sounds, (Math.random() < 0.5 ? -1 : 1) * some(0.45, 0.9));
  }
}
