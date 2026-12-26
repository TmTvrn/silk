/** Nine floors, nine bands. Each plays the same tune, and has its own way of getting it wrong. */
import type { Instruments } from "../instruments.ts";
import type { Chord } from "./tune.ts";
import { firstNote } from "./tune.ts";

export interface Style {
  /** Beats to the bar. */
  meter: 3 | 4;
  /** Beats a second when nobody is hauling. */
  beat: number;
  drone: number;
  wind: number;
  play: (band: Instruments, now: Moment) => void;
}

/** Where we are, and how much of the band should be playing. */
export interface Moment {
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

const chance = (p: number): boolean => Math.random() < p;
const clack = (band: Instruments, t: number, k: number, f: number, pan = 0, q = 9): void =>
  band.puff("bandpass", f, f * 0.8, q, 0.035, k * 2.4, 0.001, t, 0.16, pan);
const broom = (band: Instruments, t: number, k: number, dur: number, pan = 0): void =>
  band.puff("bandpass", 2300, 4200, 0.8, dur, k, dur * 0.45, t, 0.25, pan);

/** Lobby. A celeste that has been playing to nobody, and the lift. */
const lobby: Style = {
  meter: 4, beat: 1.65, drone: 0.07, wind: 0.02,
  play: (band, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
    if (tune !== null && (heat !== 1 || bar < 4)) band.strike("celeste", tune + 24, heat === 0 ? 0.42 : 0.24 - thin * 0.08, t, 5200, 0.8);
    if (heat === 0) {
      if (tick % 8 === 4) band.pluck(chord[tick > 4 ? 2 : 1], 0.24, t, 1500, 0.9);
      if (tick === 0 && bar % 4 === 3) band.strike("bell", 19, 0.12, t, 3600, 1);
      return;
    }
    if (tick % 2 === 0) {
      const i = [0, 2, 1, 2][(tick / 2) % 4] as number;
      band.pluck((chord[i] as number) + (heat === 2 && tick % 4 === 2 ? 12 : 0), tick % 8 === 0 ? 0.4 : 0.26, t, 1500 + heat * 500, 0.4);
    }
    if (tick % 8 === 0) band.bass(root, t, 0.3, six * 6);
    if (tick % 4 === 0) band.thump(t, heat === 2 ? 0.42 : 0.26);
    if (heat === 2 && thin < 0.8 && tick % 4 === 2) clack(band, t, half ? 0.2 : 0.1, 3400, 0.3);
    if (half && tick % 4 === 3) band.pluck(root + 13, 0.3, t, 1500, 0.3);
  }
};

/** Linen. A harp, and sheets being folded. */
const linen: Style = {
  meter: 4, beat: 1.6, drone: 0.06, wind: 0.025,
  play: (band, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
    if (tick === 0) chord.forEach((c, i) => band.pluck(c + (i === 0 ? 0 : 12), 0.32, t + i * 0.045, 2600, 0.8));
    if (tune !== null && (heat !== 1 || bar % 4 < 2)) band.pluck(tune + 12, 0.34, t + (tick === 0 ? 0.135 : 0), 3000, 0.8);
    if (tick % 8 === 4) broom(band, t, heat === 0 ? 0.05 : 0.11, six * 3, tick === 4 ? -0.4 : 0.4);
    if (heat === 0) return;
    if (tick % 4 === 0) band.thump(t, heat === 2 ? 0.4 : 0.24);
    if (tick === 0 || tick === 6 || tick === 10) band.bass(root + (tick === 10 ? 12 : 0), t, 0.27, six * 3.5);
    if (heat < 2) return;
    if (thin < 0.7 && tick % 4 === 2) band.pluck((chord[(tick >> 2) % 3] as number) + 12, 0.26, t, 1800, 0.4);
    if (half && tick % 2 === 1) broom(band, t, 0.05, six, tick % 4 === 1 ? -0.6 : 0.6);
    if (half && tick === 0 && bar % 2 === 0) band.bowed(root + 13, t, six * 14, 0.04, 900);
  }
};

/** Kitchens. Pans, a clock, and everybody on tiptoe. */
const kitchens: Style = {
  meter: 4, beat: 1.72, drone: 0.065, wind: 0.02,
  play: (band, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
    if (tick % 4 === 0) clack(band, t, heat === 0 ? 0.13 : 0.16, tick % 8 === 0 ? 1500 : 1150, 0.35, 14);
    if (tune !== null) band.pluck(tune + 12, heat === 0 ? 0.5 : 0.34, t, 1900, heat === 0 ? 0.7 : 0.35);
    if (heat === 0) return;
    // Three, three, two.
    const skip = [0, 3, 6, 8, 11, 14].indexOf(tick);
    if (skip >= 0) band.pluck((chord[skip % 3] as number) + (skip > 2 ? 12 : 0), 0.36, t, 1300 + heat * 300, 0.25);
    if (tick === 0 || tick === 6 || tick === 14) band.bass(tick === 14 ? root + 7 : root, t, 0.3, six * 2.4);
    if (tick % 4 === 0) band.thump(t, heat === 2 ? 0.4 : 0.22);
    if (heat < 2) return;
    if (thin < 0.75 && [2, 5, 10, 13].includes(tick)) band.strike("box", [31, 38, 34, 29][(tick + bar) % 4] as number, 0.09, t, 9000, 0.3, -0.5);
    if (half && tick % 2 === 0) clack(band, t, 0.12, 4200 + (tick % 8) * 260, tick % 4 === 0 ? -0.6 : 0.6, 18);
    if (half && (tick === 4 || tick === 12)) band.pluck(root + 18, 0.34, t, 2000, 0.3);
  }
};

/** Ballroom. A waltz for people with fewer and fewer feet. */
const ballroom: Style = {
  meter: 3, beat: 2.05, drone: 0.05, wind: 0.02,
  play: (band, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
    // It loses its place as she loses her leg, and it was never quite in tune.
    const lost = (half ? 0.12 : 0) + thin * 0.2;
    const sour = (semi: number): number => semi + (Math.random() - 0.5) * (0.12 + lost);
    const late = tick > 0 ? Math.random() * six * lost * 1.6 : 0;
    if (tune !== null) {
      const long = tick === 0 && bar !== 5 && bar !== 6 ? 7 : 3.6;
      if (heat === 0) band.strike("celeste", sour(tune + 12), 0.26, t, 2600, 1);
      else if (!chance(lost * 0.7)) band.bowed(sour(tune + 12), t + late, six * long, heat === 2 ? 0.075 : 0.05, 2300, 0.07, 0.6);
    }
    if (heat === 0) {
      if (tick === 0) band.pluck(root + 12, 0.22, t, 1200, 1);
      return;
    }
    if (tick === 0) {
      band.bass(root, t, 0.32, six * 6);
      band.thump(t, heat === 2 ? 0.46 : 0.28);
    } else if (tick % 4 === 0 && !chance(lost)) {
      for (const c of chord) band.pluck(sour(c + 12), 0.17, t + late, 2200, 0.4);
      if (heat === 2) clack(band, t + late, 0.12, 2600, 0.3, 4);
    }
    if (heat === 2 && thin < 0.6 && tick % 2 === 0) band.strike("celeste", (chord[(tick / 2) % 3] as number) + 24, 0.08, t, 6000, 0.7);
    if (half && tick === 10) band.pluck(root + 13, 0.34, t, 1400, 0.4);
  }
};

/** Winter Garden. Wet glass and drips, on a trellis of five. */
const garden: Style = {
  meter: 4, beat: 1.75, drone: 0.05, wind: 0.045,
  play: (band, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
    if (tune !== null) band.glass(tune + 12, t, six * (tick === 0 ? 11 : 6), 0.15, 1);
    if (tick % 2 === 1 && chance(heat === 0 ? 0.05 : 0.09)) {
      band.strike("box", (chord[Math.floor(Math.random() * 3)] as number) + 36, 0.08, t, 7000, 1.4, Math.random() * 1.4 - 0.7);
    }
    if (heat === 0) return;
    const vine = [0, 3, 6, 9, 12].indexOf(tick);
    if (vine >= 0) band.pluck((chord[[0, 1, 2, 1, 2][vine] as number] as number) + (vine > 2 ? 12 : 0), vine === 0 ? 0.4 : 0.28, t, 1700 + heat * 400, 0.7);
    if (tick === 0 || (heat === 2 && tick === 9)) band.bass(root, t, 0.3, six * 7);
    if (tick % 4 === 0) band.thump(t, heat === 2 ? 0.42 : 0.2);
    if (heat < 2) return;
    if (thin < 0.7 && tick === 0 && bar % 2 === 0) band.glass(root + 24 + (half ? 6 : 7), t, six * 28, 0.07, 1, 0.5);
    if (half && tick % 3 === 0) band.pluck(root + (tick % 6 === 0 ? 12 : 13), 0.24, t, 1200, 0.3);
    if (tick % 4 === 2) clack(band, t, 0.09, 900, -0.4, 6);
  }
};

/** Cellar. A long way down: the boiler breathing, a pipe that knocks, and what is left of the tune. */
const cellar: Style = {
  meter: 4, beat: 2.05, drone: 0.085, wind: 0.01,
  play: (band, { t, six, tick, bar, heat, thin, tune, chord, root }) => {
    if (tune !== null) band.pluck(tune, heat === 0 ? 0.4 : 0.3, t, 900, 1.1);
    // In, and out.
    if (tick === 0) band.bowed(root - 12, t, six * 7, 0.07, 260, 0.25);
    if (tick === 8) band.bowed(root - 5, t, six * 7, 0.05, 200, 0.25);
    if (bar % 2 === 1 && (tick === 6 || tick === 7 || tick === 10)) clack(band, t, 0.09, 620, tick === 10 ? 0.6 : -0.5, 22);
    if (heat === 0) return;
    if (tick === 0 || tick === 10) band.bass(root, t, 0.32, six * 5);
    if (tick % 8 === 0) band.thump(t, heat === 2 ? 0.44 : 0.26, 62);
    if (heat < 2) return;
    // Both of you, holding up the same thing.
    if (thin < 0.8 && tick % 4 === 2) band.pluck((chord[(tick >> 2) % 3] as number) + 12, 0.26, t, 1100, 0.6);
    if (tick === 4) band.bowed(chord[2], t, six * 11, 0.05, 600, 0.2);
  }
};

/** Nursery. A music box, someone winding it, and a heart. */
const nursery: Style = {
  meter: 3, beat: 1.9, drone: 0.045, wind: 0.015,
  play: (band, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
    const flat = heat === 0 ? (bar === 7 ? 0.25 : bar === 6 ? 0.08 : 0) : 0;
    if (tune !== null) band.strike("box", tune + 24 - flat, 0.3, t, 7000, 0.7);
    if (tick % 4 === 2 && heat < 2) band.strike("box", (chord[(tick >> 2) % 3] as number) + 12, 0.11, t, 3800, 0.7);
    if (heat === 0) {
      if (bar === 7 && tick >= 4) clack(band, t, 0.04, 2900 + tick * 60, 0.2, 20);
      return;
    }
    // Lub, dub.
    if (tick === 0) band.thump(t, heat === 2 ? 0.5 : 0.34, 84);
    if (tick === 2) band.thump(t, heat === 2 ? 0.34 : 0.2, 74);
    if (tick === 0) band.bass(root, t, 0.26, six * 8);
    if (heat < 2) return;
    if (tick % 2 === 0) band.pluck((chord[[0, 1, 2, 1, 2, 1][tick / 2] as number] as number) + (half ? 0 : 12), 0.26, t, 1500, 0.35);
    if (tick === 8) band.thump(t, 0.3, 90);
    // Something breathing with it in the dark.
    if (thin < 0.75 && tick === 0) for (const c of [chord[0], chord[2]]) band.bowed(c - (half ? 0 : 12), t, six * 11, 0.045, half ? 1300 : 700, 0.2);
    if (half && tick % 4 === 3) band.strike("box", 37, 0.08, t, 9000, 0.5, 0.6);
  }
};

/** Loom. The whole room is the instrument. */
const loom: Style = {
  meter: 4, beat: 1.92, drone: 0.075, wind: 0.015,
  play: (band, { t, six, tick, bar, heat, half, thin, tune, chord, root }) => {
    // The shuttle goes over, the reed comes down, the shuttle comes back.
    const over = tick % 8 < 4;
    if (heat === 0) {
      if (tick % 8 === 0) clack(band, t, 0.12, 620, tick ? 0.5 : -0.5, 5);
      if (tune !== null) band.pluck(tune, 0.34, t, 1500, 0.7);
      return;
    }
    const q = tick % 4;
    if (q < 3) clack(band, t, q === 0 ? 0.15 : 0.09, 1500 + q * 330, (over ? 1 : -1) * (q * 0.4 - 0.5), 7);
    else clack(band, t, 0.2, 520, 0, 3);
    if (q === 0) band.thump(t, heat === 2 ? 0.44 : 0.3);
    const warp = [0, 0, 12, 0, 7, 0, 12, 0][tick % 8] as number;
    if (heat === 2 || tick % 2 === 0) band.pluck(root + 12 + warp, q === 0 ? 0.34 : 0.2, t, 1300 + heat * 350 + (half ? 500 : 0), 0.25);
    if (tick % 8 === 0) band.bass(root, t, 0.28, six * 6);
    if (tune !== null && (heat === 2 ? thin < 0.85 : bar >= 4)) band.bowed(tune + (half ? 12 : 0), t, six * (tick === 0 ? 10 : 4), 0.07, 1500, 0.08, 0.5);
    if (half && [1, 6, 9, 14].includes(tick)) clack(band, t, 0.18, 3600, over ? 0.7 : -0.7, 12);
    if (half && tick === 12 && bar % 2 === 1) for (const c of chord) band.pluck(c + 13, 0.2, t, 2600, 0.4);
  }
};

/** Roof. Wind, one string, and her. */
const roof: Style = {
  meter: 4, beat: 2.1, drone: 0.035, wind: 0.17,
  play: (band, { t, six, tick, bar, heat, half, thin, tune, root }) => {
    const first = firstNote(bar) + 12;
    if (heat === 0) {
      if (tick === 0 && bar % 2 === 0) band.bowed(first, t, six * 20, 0.05, 1700, 0.7, 1);
      return;
    }
    if (tick === 0) band.thump(t, 0.44, 86);
    if (tick === 8) band.thump(t, heat === 2 ? 0.4 : 0.24, 78);
    if (heat === 1) {
      if (tick !== 0) return;
      band.bowed(first, t, six * 14, 0.065, 2000, 0.3, 0.9);
      band.bass(root, t, 0.2, six * 12);
      return;
    }
    if (tune !== null) band.bowed(tune + 12, t, six * (tick === 0 ? 10 : 4), 0.09, 2600, 0.08, 0.8);
    // Under the last of it there is hardly a band left at all.
    if (thin > 0.85) return;
    if (tick % 2 === 0) band.bowed(root + 12 + (half && tick % 8 === 6 ? 1 : 0), t, six * 1.5, 0.05, 900 + thin * 500, 0.02, 0.2);
    if (tick % 4 === 0) band.bass(root, t, 0.24, six * 3);
    if (!half) return;
    if (tick % 4 === 2) band.thump(t, 0.3, 104);
    if (tick % 2 === 1) clack(band, t, 0.08, 5200, tick % 4 === 1 ? -0.5 : 0.5, 3);
  }
};

const STYLES: readonly Style[] = [lobby, linen, kitchens, ballroom, garden, cellar, nursery, loom, roof];

/** After hours the band has moved rooms, and would like to get home. */
const LATE_STYLES: readonly Style[] = [ballroom, garden, linen, kitchens, loom, cellar, lobby, nursery, roof].map((style) => ({ ...style, beat: style.beat * 1.06 }));

export const styleOf = (floor: number, late = false): Style => (late ? LATE_STYLES : STYLES)[floor] as Style;
