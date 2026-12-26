/**
 * What she does with herself on each landing while she talks to you. She is the
 * housekeeper here: she put everyone to bed, and it is never quite finished.
 * Each of these is short, is done with whatever legs she still has, and is left
 * half done the moment you take hold of something.
 */
import { ease, lerp, smooth } from "../../shared/math.ts";
import type { Goal } from "./legs/gait.ts";
import type { Reach } from "./legs/reach.ts";
import { hold } from "./legs/reach.ts";

export interface Manner {
  /** Seconds it takes, and what each leg does in it, `u` seconds in. Whatever is not mentioned holds on. */
  length: number;
  legs: (r: Reach, u: number) => Goal | null;
  /** How she leans with it. */
  lean?: (u: number) => number;
  /** The foot she watches herself use, for these seconds of it. */
  watches?: { leg: number; from: number; to: number };
  /** Something of hers held between her front feet, while this is above 0. */
  cloth?: (u: number) => number;
}

/** A foot in the air, measured from the middle of her and never mirrored. */
const at = ({ posture }: Reach, x: number, y: number, rate = 15, damping = 0.7): Goal => ({ kind: "free", x: posture.x + x, y: posture.y + y, rate, damping });

/** Comes down on every beat and is up between them: 1 at the top. */
const tapping = (u: number, beat: number): number => Math.pow(Math.abs(Math.sin((u / beat) * Math.PI)), 0.6);

/** Lobby: where to hold on. She pats it. */
const pats: Manner = {
  length: 3,
  legs(r, u) {
    const turn = r.i === 4 ? u - 0.2 : r.i === 0 ? u - 1.6 : -1;
    if (turn < 0 || turn > 1.2) return null;
    return at(r, r.side * (8.4 - 1.1 * tapping(turn, 0.4)), -4.6 + 0.4 * tapping(turn, 0.4), 22, 0.8);
  }
};

/** Linen: a sheet the size of a handkerchief, shaken out, folded, and folded again. */
const folds: Manner = {
  length: 4.2,
  legs(r, u) {
    if (r.pair !== 0 || u > 3.8) return null;
    // Her feet come together for it, and it falls open as they part.
    const fold = u < 0.4 ? 0 : u < 0.9 ? ease((u - 0.4) * 2) : u < 1.3 ? 1 : 0.5 + 0.5 * Math.cos((u - 1.3) * 2.6);
    const shake = u > 0.8 && u < 1.4 ? Math.sin((u - 0.8) * 21) * 0.5 : 0;
    return at(r, r.side * lerp(0.35, 2.7, fold), -5 + shake - 0.7 * (1 - fold), 17, 0.75);
  },
  cloth: (u) => ease((u - 0.38) * 2.4) * ease((3.75 - u) * 4)
};

/** Kitchens: about so big. No: about so big. */
const measures: Manner = {
  length: 3.6,
  legs(r, u) {
    if (r.pair !== 0 || u > 3.3) return null;
    const gap = u < 1.5 ? 1.7 : lerp(1.7, 0.55, ease((u - 1.5) * 2.2));
    const nod = u > 1.9 ? 0.25 * tapping(u - 1.9, 0.42) : 0;
    return at(r, r.side * gap, -6.6 + nod, 13, 0.7);
  },
  lean: (u) => 0.13 * ease(u) * ease(3.4 - u)
};

/** Ballroom: one, two, three. She never learned. */
const waltz: Manner = {
  length: 4.8,
  legs(r, u) {
    if (r.pair !== 0) return null;
    const beat = u * 1.55;
    const step = Math.floor(beat) % 3;
    const up = Math.pow(Math.sin((beat % 1) * Math.PI), 0.7);
    // One is a real step. Two and three are only the toe.
    if (r.i === 0) return at(r, -4.2 - (step === 0 ? 1.1 * up : 0), -6.2 + (step === 0 ? 1.5 : 0.55) * up, 21, 0.75);
    return at(r, 4.6 + 1.5 * Math.sin((beat / 3) * Math.PI * 2), -3.3 + 0.9 * Math.cos((beat / 3) * Math.PI * 2), 9, 0.7);
  },
  lean: (u) => 0.1 * Math.sin(((u * 1.55) / 3) * Math.PI * 2) * ease(u * 1.5) * ease((4.8 - u) * 1.5)
};

/** Winter Garden: the leg she carried you all in on. She holds it out in front of her, and strokes it. */
const strokes: Manner = {
  length: 4.6,
  legs(r, u) {
    if (r.i === 0) return u < 4.2 ? at(r, -0.4, -6.6 - 0.16 * Math.sin(u * 1.4), 9, 0.8) : null;
    if (r.i !== 4 || u < 0.6 || u > 4) return null;
    // Down along the shin of it, and back round for the next.
    const v = ((u - 0.6) * 0.6) % 1;
    const k = v < 0.72 ? smooth(v / 0.72) : 1 - smooth((v - 0.72) / 0.28);
    const lift = v < 0.72 ? 0 : 1.1 * Math.sin(((v - 0.72) / 0.28) * Math.PI);
    return at(r, lerp(-2.5, -0.1, k) + lift * 0.7, lerp(-4, -5.9, k) - lift, 14, 0.85);
  },
  lean: (u) => -0.09 * ease(u) * ease(4.4 - u),
  watches: { leg: 0, from: 0.3, to: 3.9 }
};

/** Nursery: every night, along the row. Tonight there is one she goes back for. */
const counts: Manner = {
  length: 4.9,
  legs(r, u) {
    if (r.i !== 4 || u > 4.6) return null;
    const n = Math.min(6, u / 0.52);
    const which = u < 3.7 ? Math.floor(n) : 6;
    const along = which + (u < 3.12 ? smooth(Math.min(1, (n % 1) * 2.4)) : 0);
    const hop = u < 3.12 ? Math.sin(Math.min(1, (n % 1) * 2.4) * Math.PI) * 0.75 : u < 3.7 ? 0 : 1.1 * tapping(u - 3.7, 0.45);
    return at(r, -1.6 + Math.min(6, along) * 0.95, -6.2 + hop, 22, 0.8);
  },
  watches: { leg: 4, from: 0.1, to: 4.4 }
};

/** Loom: she plucks her own line, and listens to it. */
const plucks: Manner = {
  length: 3.2,
  legs(r, u) {
    if (r.i !== 3 || u > 2.7) return null;
    const pluck = u > 0.6 && u < 0.78 ? 1 : 0;
    return { kind: "free", x: r.tip.x - (pluck ? 1.9 : 0.25 + 0.6 * ease((u - 0.8) * 3)), y: r.tip.y + 1.5, rate: pluck ? 30 : 13, damping: 0.6 };
  }
};

/** Roof: six days. She has counted that, too. */
const days: Manner = {
  length: 5.2,
  legs(r, u) {
    if (r.i !== 7 || u < 0.4 || u > 4.9) return null;
    const n = Math.min(6, (u - 0.4) / 0.72);
    return { kind: "free", x: r.tip.x + 0.15 + (n < 6 ? 0.75 * tapping((u - 0.4) % 0.72, 0.72) : 0), y: r.tip.y + 2.6 - 0.16 * Math.floor(n), rate: 15, damping: 0.85 };
  }
};

export const MANNERS: readonly Manner[] = [pats, folds, measures, waltz, strokes, pats, counts, plucks, days];

/** On any of them, washing her face: with whichever foreleg she has left. */
export const washes: Manner = {
  length: 2.3,
  legs(r, u) {
    const washer = (r.sim.weaver.legHp[4] as number) > 0 ? 4 : 0;
    if (r.i !== washer || u > 2.1) return null;
    const [x, y] = r.posture.onHead(r.side * (0.5 + 0.14 * Math.sin(u * 13)), 2.2 + 0.5 * Math.sin(u * 9.5));
    return { kind: "free", x, y, rate: 13, damping: 0.8 };
  }
};

/** Looking down at you from over a doorway, with her front feet on the top of it. */
export function perched(r: Reach): Goal | null {
  return r.pair === 0 ? hold(r, r.side < 0 ? 3.4 : 4, -5.6, 5) : null;
}
