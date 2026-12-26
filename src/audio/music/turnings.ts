/**
 * What is played when she is not fighting you, or it is not a fight yet: over
 * her, all the way down, in the dark, and in front of three things she would
 * rather be doing. Mostly it is what is left out.
 */
import { passing } from "../../sim/falling.ts";
import { isDark } from "../../sim/hush.ts";
import type { Sim } from "../../sim/sim.ts";
import { FALL } from "../../sim/tuning.ts";
import { frayed } from "../sounds/nerves.ts";
import type { Instruments } from "../instruments.ts";
import type { Moment } from "./floorStyles.ts";
import { styleOf } from "./floorStyles.ts";
import { barAt, firstNote } from "./tune.ts";

export type Turning = "cut" | "down" | "dark" | "truce" | "loom" | "shade";
type Play = (band: Instruments, now: Moment, by: { sim: Sim; count: number }) => void;

/** Beats a second, how much there is of the three low notes under it, and of the wind. */
export const PACE: Readonly<Record<Turning, { beat: number; drone: number; wind: number }>> = {
  cut: { beat: 1.7, drone: 0.03, wind: 0.05 },
  down: { beat: 1.9, drone: 0, wind: 0.34 },
  dark: { beat: 1.2, drone: 0.03, wind: 0.008 },
  truce: { beat: 1.35, drone: 0.05, wind: 0.01 },
  loom: { beat: 1.9, drone: 0.05, wind: 0.01 },
  shade: { beat: 1.1, drone: 0, wind: 0.09 }
};

/** One held note. It goes up a step for every strand that has gone, and nobody breathes. */
const HELD = [0, 3, 6, 11] as const;
const cut: Play = (band, { t, six, tick }, { sim }) => {
  const gone = frayed(sim);
  const semi = HELD[Math.round(gone * 4)];
  if (semi === undefined) return;
  if (tick === 0) {
    band.bowed(semi, t, six * 12.4, 0.075 + 0.05 * gone, 1300 + 1500 * gone, 0.12, 0.8);
    if (gone > 0.6) band.bowed(semi + 12, t, six * 12.4, 0.04, 3000, 0.3, 0.9);
  }
  // And she is on her way.
  const { near } = sim.cut;
  if (near > 0.15 && tick % (near > 0.65 ? 2 : 4) === 0) band.pluck(tick % 8 < 4 ? -12 : -11, 0.14 + near * 0.3, t, 600 + near * 900, 0.2);
};

/** Everywhere you have been, going by from the top: a bar of each, as it was when you first got there and hung in the doorway. */
const down: Play = (band, now, { sim, count }) => {
  // The last of it is only wind.
  if (sim.falling.fallen > FALL.DISTANCE * 0.95) return;
  const style = styleOf(passing(sim));
  const long = style.meter * 4;
  const bar = 7 - (Math.floor(count / long) % 8);
  const tick = count % long;
  style.play(band, { ...now, ...barAt(bar, tick, style.meter, false), bar, tick, heat: 0, half: false, thin: 0 });
};

/** Only the cradles. She does the rest of it herself. */
const dark: Play = (band, { t, tick, bar }) => {
  if (tick === 0 || tick === 6) band.puff("bandpass", tick ? 420 : 520, 330, 11, 0.16, 0.16, 0.04, t, 0.6, tick ? 0.4 : -0.4);
  if (tick === 0 && bar % 4 === 3) band.strike("box", 31, 0.05, t, 4000, 1.2, 0.5);
};

/** Two on one tune: hers low down and yours high up, neither of them able to do without the other. When it has her, she drops out. */
const truce: Play = (band, { t, six, tick, bar, tune, chord, root }, { sim }) => {
  const has = sim.weaver.mode === "braced";
  if (tick === 0) band.bass(root, t, 0.2, six * 11);
  if (!has) {
    if (tick % 6 === 0) band.bowed(-12 + (tick ? 1 : 0), t, six * 5.5, 0.06, 420, 0.05, 0.5);
    return;
  }
  if (tick === 0) chord.forEach((c, i) => band.bowed(c - 12, t, six * 11.5, 0.045, 520, 0.4, 0.7, i * 0.4 - 0.4));
  if (tune === null) return;
  band.bowed(tune, t, six * (tick === 0 ? 7 : 4), 0.055, 800, 0.15, 0.7);
  band.strike("celeste", tune + 24, 0.2, t + 0.02, 3600, 0.9);
  if (bar % 4 === 3 && tick === 0) band.pluck(chord[2], 0.2, t + six * 6, 1200, 0.8);
};

/** The loom is the band (sounds/loomBeat.ts). It stops for one thing, and then there is one long note. */
const loom: Play = (band, { t, six, tick, bar, chord, tune }, { sim }) => {
  if (sim.weaver.mode === "stills") {
    if (tick === 0) band.glass(chord[2] + 12, t, six * 14, 0.13, 1);
    return;
  }
  if (tick === 0 && bar % 2 === 0) band.bowed(firstNote(bar), t, six * 20, 0.05, 900, 0.5, 0.7);
  // A thread of the tune in it, that she has been working at for a long time.
  if (tune !== null && bar % 4 > 1) band.pluck(tune + 12, 0.16, t, 1700, 0.8);
};

/** One bird, and then another one answering. */
function bird(band: Instruments, t: number, near: number): void {
  const pan = Math.random() * 1.6 - 0.8;
  const f = 2300 + Math.random() * 1500;
  const notes = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < notes; i++) {
    const up = i % 2 === 0 ? 1.28 : 0.84;
    band.tone("sine", f * (1 + 0.05 * i), f * up, 0.07, 0.05 * near, t + i * 0.12 + Math.random() * 0.02, 0.9, pan);
  }
}

/** Almost nothing. More birds, the more day there is. */
const shade: Play = (band, { t, six, tick, bar, thin }) => {
  if (tick === 0 && bar % 2 === 0) band.bowed(firstNote(bar) + 12, t, six * 19, 0.045, 1900, 0.8, 1);
  if (tick === 0 && bar % 4 === 0) band.bass(-12, t, 0.14, six * 12);
  if (tick % 3 === 0 && Math.random() < 0.07 + 0.2 * thin) bird(band, t + Math.random() * six, 0.5 + 0.5 * thin);
};

export const TURNINGS: Readonly<Record<Turning, Play>> = { cut, down, dark, truce, loom, shade };

/** Which of these it is, if it is any of them. */
export function turningOf(sim: Sim): Turning | null {
  if (sim.act !== "fight") return null;
  if (sim.phase === "cut") return "cut";
  if (sim.phase === "fall") return "down";
  if (isDark(sim)) return "dark";
  return sim.phase === "duel" && sim.weaver.mode !== "enter" ? sim.plan.last : null;
}
