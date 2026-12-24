/** What you do, and what is done to you. */
import { chargeOf } from "../../sim/larva/charge.ts";
import type { Charge } from "../../sim/larva/charge.ts";
import { ARENA, LINE } from "../../sim/tuning.ts";
import type { Hurt } from "../../sim/types.ts";
import { hz } from "../pitch.ts";
import { catchNote } from "../sounds/catches.ts";
import { clack } from "../sounds/shuttle.ts";
import type { Sounds } from "../sounds/sounds.ts";
import type { Band, Cues } from "./cues.ts";

/** What goes in, rather than knocks you. */
const SHARP: ReadonlySet<Hurt> = new Set(["thorn", "spines", "barrier", "web"]);

/** A line sings as it lets go, an octave up if it was full. */
const pitchOf = (power: number): number => (power >= LINE.FULL ? 12 : Math.round(power * 12));

/** A step caught: the note, and a moment's room for it. */
function caught(band: Band, step: Exclude<Charge, 0>): void {
  const now = band.ctx.currentTime;
  // A line trembling on a threshold says it once.
  if (step === band.step && now - band.caught < 0.35) return;
  band.step = step;
  band.caught = now;
  catchNote(band.s, step);
}
/** A loose line has no note in it: only you, going by. */
const toss = (s: Sounds): void => {
  s.hiss("bandpass", 420, 1500, 1.4, 0.16, 1.1, { attack: 0.05, wet: 0.15 });
};
/** D minor without its awkward notes, two octaves and a bit, for the reel. */
const LADDER = [12, 15, 17, 19, 22, 24, 27, 29, 31, 34, 36, 39] as const;

export const LARVA_CUES: Cues = {
  cling(_e, { s }) {
    s.clip("stick", 0.9);
    s.hiss("lowpass", 900, 200, 0.7, 0.07, 0.3, { attack: 0.002, wet: 0.1 });
  },
  taut(_e, band) {
    caught(band, 1);
  },
  full(_e, band) {
    caught(band, 2);
  },
  over(_e, band) {
    caught(band, 3);
  },
  slip(_e, { s }) {
    s.clip("snap", 0.4, { rate: 1.3 });
    s.hiss("bandpass", 1800, 500, 2, 0.22, 0.3);
  },
  leap(_e, { s }) {
    s.hiss("bandpass", 700, 1500, 1.2, 0.12, 0.16);
  },
  fling(e, { s }) {
    if (chargeOf(e.power) === 0) return toss(s);
    s.pluck(pitchOf(e.power), 0.55 + e.power * 0.55, 1600 + e.power * 6500);
    if (e.power > 0.3) s.clip("fling", 0.3 + 0.35 * e.power, { rate: 0.95 + e.power * 0.15 });
    s.hiss("bandpass", 500, 2400 * (0.4 + e.power), 1, 0.26, 0.24 * e.power, { attack: 0.03 });
  },
  soar(e, { s }) {
    if (chargeOf(e.power) === 0) return toss(s);
    s.pluck(pitchOf(e.power), 0.5 + e.power * 0.5, 1600 + e.power * 6500, { wet: 0.6 });
    if (e.power > 0.3) s.clip("fling", 0.25 + 0.3 * e.power, { rate: 0.9 + e.power * 0.15 });
  },
  wind(e, band, sim) {
    const { s } = band;
    const { wound } = sim.larva;
    const up = wound >= band.wound;
    band.wound = wound;
    const now = band.ctx.currentTime;
    if (now - band.ticked < 0.045) return;
    band.ticked = now;
    // A rung of the scale for each half turn: up the ladder as you wind, down it as you are let out.
    const rung = Math.max(0, Math.min(LADDER.length - 1, Math.round(wound * 2)));
    const f = hz(LADDER[rung] as number);
    const pan = Math.max(-0.5, Math.min(0.5, e.x / ARENA.HALF_WIDTH));
    s.tone("triangle", f, f * (up ? 1.04 : 0.96), 0.055, up ? 0.3 : 0.2, { wet: 0.15, pan });
    s.hiss("bandpass", f * 4, f * 3, 6, 0.012, up ? 0.55 : 0.25, { attack: 0.001, wet: 0.1, pan });
    // The pawl dropping in behind: only on the way up.
    if (up) s.hiss("bandpass", f * 5, f * 4, 6, 0.01, 0.35, { attack: 0.001, after: 0.035, wet: 0.1, pan });
  },
  sink(_e, { s }) {
    s.clip("bite", 0.4, { rate: 0.75, wet: 0.2 });
    s.tone("sine", 130, 52, 0.22, 0.7);
    s.hiss("lowpass", 1500, 260, 1, 0.12, 0.5, { attack: 0.002 });
  },
  chew(_e, { s }) {
    for (let i = 0; i < 3; i++) s.hiss("bandpass", 1500 - i * 330, 480, 4, 0.045, 0.6, { attack: 0.002, after: i * 0.035, wet: 0.1 });
    s.tone("sine", 96, 58, 0.1, 0.5, { wet: 0.1 });
  },
  zip(e, { s }) {
    s.pluck(19, 0.5, 7000, { wet: 0.4 });
    s.hiss("bandpass", 900, 5200, 2.4, 0.16, 0.4, { attack: 0.01, wet: 0.25, pan: -e.side * 0.6 });
  },
  moult(_e, { s }) {
    // Dry skin splitting, and something new and wet underneath.
    for (let i = 0; i < 16; i++) {
      s.hiss("bandpass", 1700 + Math.random() * 3200, 1400, 6, 0.03, 0.2 + Math.random() * 0.3, { attack: 0.001, after: 0.15 + Math.pow(i / 16, 0.8) * 1.8 + Math.random() * 0.05, wet: 0.3, pan: Math.random() - 0.5 });
    }
    s.clip("stick", 0.5, { rate: 0.6, wet: 0.4 });
    [0, 7, 12, 14, 19].forEach((n, i) => s.ring("celeste", n + 12, 0.3, { after: 1.9 + i * 0.09, wet: 1 }));
  },
  latch(_e, { s }) {
    s.clip("stick", 0.6, { rate: 1.25 });
    s.pluck(7, 0.4, 3200);
  },
  slimed(_e, { s }) {
    s.clip("splat", 0.8, { rate: 0.72, wet: 0.2 });
    s.clip("stick", 0.7, { rate: 0.75 });
  },
  wriggle(e, { s }) {
    // Four rising steps to the way out.
    const step = [12, 7, 5, 3, 0, -2, -5][Math.min(6, e.left)] as number;
    s.pluck(step, 0.42, 2600, { wet: 0.3 });
    s.clip("stick", 0.45, { rate: 1.35 });
  },
  tore(_e, { s }) {
    s.clip("snap", 0.7, { rate: 1.12, wet: 0.25 });
    s.clip("splat", 0.4, { rate: 1.3 });
  },
  hurt(e, { s }) {
    s.clip(SHARP.has(e.by) ? "bite" : "struck", 0.6);
    if (e.by === "shuttle") clack(s, 0);
    if (e.by === "barrier" || e.by === "web" || e.by === "lift") {
      s.ring("bell", -9, 0.55, { wet: 0.6 });
      s.hiss("bandpass", 1900, 900, 5, 0.09, 0.5, { attack: 0.001, wet: 0.3 });
    }
    s.tone("sine", 220, 48, 0.4, 0.6, { wet: 0.4 });
    s.pluck(-1, 0.6, 1500, { wet: 0.7, after: 0.02 });
  },
  mend(_e, { s }) {
    [12, 16, 19, 24].forEach((semi, i) => s.pluck(semi, 0.34, 6000, { wet: 0.8, after: i * 0.07 }));
  },
  dead(_e, { s }) {
    s.clip("snap", 0.8, { rate: 0.8, wet: 0.6 });
    s.clip("slow", 0.4, { rate: 0.9, wet: 0.5, dur: 2.2 });
    s.pluck(-13, 0.9, 1200, { wet: 0.9, after: 0.05 });
  }
};
