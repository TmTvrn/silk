import { liftNearness } from "../../sim/hazards/lift.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Instruments } from "../instruments.ts";
import type { VoiceSynth } from "../voiceSynth.ts";
import type { Moment } from "./floorStyles.ts";
import { styleOf } from "./floorStyles.ts";
import { firstNote } from "./tune.ts";
import type { Turning } from "./turnings.ts";
import { TURNINGS } from "./turnings.ts";

/** What is played while what is going on. Every part is the same lullaby, with more or less left out. */
export type Part = "none" | "sleep" | "run" | "floor" | "hang" | "fall" | "dawn" | "kept" | Turning;

/** The piece as a whole, for parts that need more than the moment. */
export interface Performance {
  sim: Sim;
  voice: VoiceSynth;
  /** How many of the freed are there to sing. */
  company: number;
  /** The title is showing. */
  title: boolean;
  /** Sixteenths since the part began, and how many times the tune has gone round. */
  count: number;
  pass: number;
}

const heart = (band: Instruments, { t, tick }: Pick<Moment, "t" | "tick">): void => {
  if (tick === 0) band.thump(t, 0.36, 82);
  if (tick === 2) band.thump(t, 0.22, 74);
};

type Play = (band: Instruments, now: Moment, by: Performance) => void;

/** A few drops of water, which are the tune with nearly everything left out. */
const sleep: Play = (band, { t, tick, bar }, { title }) => {
  const k = title ? 0.34 : 0.24;
  if (tick === 0) band.pluck(firstNote(bar) + (bar % 2 ? 0 : 12), k, t, 1900, 1.1);
  if (tick === 6 && bar % 4 === 1) band.pluck(19, k * 0.6, t, 1700, 1.2);
};

/** Between floors. */
const run: Play = (band, { t }, { count }) => {
  if (count % 2 === 0) band.pluck([-12, 0, -12, 1][(count / 2) % 4] as number, 0.3, t, 900 + (count % 32) * 45, 0.4);
  if (count % 4 === 0) band.thump(t, 0.5);
};

/** One strand left of several. On a single strand from the start there is nothing to notice. */
export const lastStrand = ({ act, larva }: Sim): boolean => act === "fight" && larva.hp === 1 && larva.maxHp > 1;

const floor: Play = (band, now, { sim, count }) => {
  styleOf(sim.floor, sim.difficulty === "late").play(band, now);
  // The lift does not get tired, and neither does this.
  const near = liftNearness(sim);
  if (near > 0.15 && (near > 0.6 || count % 2 === 0)) band.pluck(count % 8 < 6 ? -12 : -11, 0.12 + near * 0.18, now.t, 500 + near * 1300, 0.15);
  if (lastStrand(sim)) heart(band, now);
};

/** The first line of it, asked over and over, by almost nobody. */
const hang: Play = (band, { t, six, tick, bar, tune }) => {
  if (tune !== null && bar < 4) band.glass(tune + 12, t, six * 9, 0.17);
  if (tick === 0 && bar % 2 === 0) band.bass(-12, t, 0.2, six * 10);
  heart(band, { t, tick });
};

/** All the way to the end, in the major, with whoever you brought with you. */
const dawn: Play = (band, { t, six, tick, bar, tune, chord, root }, { voice, company, pass }) => {
  const full = pass % 3 === 1;
  if (tune !== null) {
    band.strike("celeste", tune + 24, full ? 0.4 : 0.48, t, 6000, 0.9);
    if (full) {
      band.bowed(tune + 12, t, six * (tick === 0 && bar % 4 !== 3 ? 8 : 5), 0.085, 2600, 0.16, 0.8);
      const friends = Math.min(5, Math.ceil(company / 5));
      for (let i = 0; i < friends; i++) voice.sing(tune + (i % 2 ? 24 : 12), t + Math.random() * 0.05, six * 6, 0.12, 1.4 + i * 0.06);
    }
  }
  if (tick % 2 === 0 && (pass > 0 || bar > 3)) {
    const i = [0, 1, 2, 1, 2, 1][tick / 2] as number;
    band.pluck((chord[i] as number) + (i === 0 ? 0 : 12), tick === 0 ? 0.42 : 0.26, t, 3000, 0.7);
  }
  if (tick === 0) {
    band.bass(root, t, 0.18, six * 11);
    chord.forEach((c, i) => band.bowed(c, t, six * 12, full ? 0.045 : 0.032, 1100, 0.5, 0.8, i * 0.4 - 0.4));
    if (bar === 7 && full) band.strike("bell", 24, 0.2, t, 5000, 1);
  }
};

/** She winds it up again and again, and it never gets to its last note. */
const kept: Play = (band, { t, six, tick, bar, tune, chord, root }, { voice, pass }) => {
  if (bar >= 7) return;
  if (tune !== null) {
    band.strike("box", tune + 24, 0.3, t, 5200, 0.8);
    if (pass % 2 === 0) voice.sing(tune, t, six * (bar === 3 ? 11 : 7), 0.42);
  }
  if (tick === 0) band.bass(root, t, 0.16, six * 12);
  if (tick % 4 === 2) band.strike("box", (chord[(tick >> 2) % 3] as number) + 12, 0.1, t, 2600, 0.7);
};

const silence: Play = () => undefined;

export const PARTS: Readonly<Record<Part, Play>> = { none: silence, sleep, run, floor, hang, fall: silence, dawn, kept, ...TURNINGS };
