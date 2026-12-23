/**
 * What the game remembers between visits. One versioned record in localStorage.
 * Anything missing, foreign or damaged is replaced by its default, field by
 * field, so an old or broken record costs you as little as possible.
 *
 * The names of these fields are the names on players' disks. Renaming one loses
 * it for everybody who has already played.
 */
import type { Levels } from "../audio/levels.ts";
import { LOUD } from "../audio/levels.ts";
import { FLOORS, SIBLINGS } from "../sim/floors.ts";
import type { Difficulty } from "../sim/types.ts";

const VERSION = 1;
const KEY = "silk.save";

export type Ending = "let" | "kept";
/** Things only one skin can do, spelled out until you have done them. */
export type Taught = "bite" | "zip" | "clear";

/** One way up, from the first floor or from one picked on the board. Falls and all. */
export interface Climb {
  from: number;
  /** The furthest landing: where you go on from. */
  floor: number;
  /** She was beating you in the duel there, so that is where you take it up. */
  duel: boolean;
  time: number;
  /** What the clock said as you left the landing. */
  since: number;
  falls: number;
  ease: Difficulty;
  /** Siblings whose cocoons are open on this climb. */
  freed: number[];
}

export interface Options extends Levels {
  muted: boolean;
  shake: boolean;
  flashes: boolean;
  hints: boolean;
}

export interface Memory {
  climb: Climb | null;
  /** Highest floor ever stood on. */
  reached: number;
  /** Every sibling ever freed. */
  freed: number[];
  /** Fastest landing-to-leg on each floor, 0 for never. */
  floors: number[];
  /** Fastest whole climb, by how it was climbed. */
  best: Partial<Record<Difficulty, number>>;
  endings: Record<Ending, boolean>;
  learned: Record<Taught, boolean>;
  options: Options;
}

export const newClimb = (ease: Difficulty, from = 0, freed: readonly number[] = []): Climb => ({
  from, floor: from, duel: false, time: 0, since: 0, falls: 0, ease, freed: [...freed]
});

type Loose = { readonly [k: string]: unknown };
const loose = (v: unknown): Loose => (typeof v === "object" && v !== null ? (v as Loose) : {});
const num = (v: unknown, lo: number, hi: number, or: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or;
const int = (v: unknown, lo: number, hi: number, or: number): number => Math.round(num(v, lo, hi, or));
const bool = (v: unknown, or: boolean): boolean => (typeof v === "boolean" ? v : or);
const ids = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < SIBLINGS))].sort((a, b) => a - b) : [];
const ease = (v: unknown): Difficulty => (v === "gentle" || v === "bare" ? v : "true");
const LONG = 360000;

/** Makes a whole record out of whatever was found. */
export function mend(found: unknown, calm: boolean): Memory {
  const r = loose(found);
  const o = loose(r.options);
  const c = loose(r.climb);
  const e = loose(r.endings);
  const k = loose(r.learned);
  const b = loose(r.best);
  const top = FLOORS.length - 1;
  const best: Memory["best"] = {};
  for (const way of ["gentle", "true", "bare"] as const) {
    const t = num(b[way], 0, LONG, 0);
    if (t > 0) best[way] = t;
  }
  const times = Array.isArray(r.floors) ? (r.floors as unknown[]) : [];
  const climb: Climb | null = typeof r.climb === "object" && r.climb !== null
    ? {
        from: int(c.from, 0, top, 0), floor: int(c.floor, 0, top, 0), duel: bool(c.duel, false),
        time: num(c.time, 0, LONG, 0), since: num(c.since, 0, LONG, 0),
        falls: int(c.falls, 0, 99999, 0), ease: ease(c.ease), freed: ids(c.freed)
      }
    : null;
  return {
    climb,
    reached: Math.max(int(r.reached, 0, top, 0), climb?.floor ?? 0),
    freed: ids(r.freed),
    floors: FLOORS.map((_, i) => num(times[i], 0, LONG, 0)),
    best,
    endings: { let: bool(e.let, false), kept: bool(e.kept, false) },
    learned: { bite: bool(k.bite, false), zip: bool(k.zip, false), clear: bool(k.clear, false) },
    options: {
      music: int(o.music, 0, LOUD, LOUD), sound: int(o.sound, 0, LOUD, LOUD), voice: int(o.voice, 0, LOUD, LOUD),
      muted: bool(o.muted, false), shake: bool(o.shake, !calm), flashes: bool(o.flashes, !calm), hints: bool(o.hints, true)
    }
  };
}

export class Save {
  data: Memory;
  private calm: boolean;
  /** Scripts and jumps by URL play on a copy that is never written. */
  private store: Storage | null = null;

  constructor(calm: boolean, scratch = false) {
    this.calm = calm;
    let found: unknown = null;
    if (!scratch) {
      try {
        this.store = localStorage;
        const text = this.store.getItem(KEY);
        const box = loose(text ? JSON.parse(text) : null);
        if (box.v === VERSION) found = box.d;
        else if (this.store.getItem("silk.muted") === "1") found = { options: { muted: true } };
      } catch {
        // A private window, or not JSON: play on without a past.
      }
    }
    this.data = mend(found, calm);
  }

  write(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify({ v: VERSION, d: this.data }));
    } catch {
      // Full or forbidden: nothing to be done, and nothing worth stopping for.
    }
  }

  /** Forgets the climbs and everyone in them. How you like your sound is not progress. */
  erase(): void {
    const { options } = this.data;
    this.data = mend({ options }, this.calm);
    this.write();
  }

  get finished(): boolean {
    return this.data.endings.let || this.data.endings.kept;
  }
}
