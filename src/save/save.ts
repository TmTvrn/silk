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
import { MARKS } from "../sim/guests/guests.ts";
import type { Difficulty, GuestKind } from "../sim/types.ts";

const VERSION = 2;
/** Before this the hotel had no cellar, and the Nursery was the sixth floor and not the seventh. */
const CELLAR = 5;
const KEY = "silk.save";

export type Ending = "let" | "kept";
/** Things you do on purpose, mostly a new skin's, spelled out until you have done them. */
export type Taught = "bite" | "zip" | "clear" | "roll";

/** One way up, from the first floor or from one picked on the board. Falls and all. */
export interface Climb {
  from: number;
  /** The furthest landing: where you go on from. */
  floor: number;
  /** Which of that floor's climbs you had got to, from 0. */
  ascent: number;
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
  /** A tap takes hold, and another lets go. */
  latch: boolean;
  /** Whether the machine was asking for less motion when these were settled. If that changes, shake and flashes go with it. */
  calm: boolean;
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
  /** Which of the guests you have come across, and which of them have come off worse. */
  met: GuestKind[];
  bested: GuestKind[];
  options: Options;
}

export const newClimb = (ease: Difficulty, from = 0, freed: readonly number[] = []): Climb => ({
  from, floor: from, ascent: 0, duel: false, time: 0, since: 0, falls: 0, ease, freed: [...freed]
});

const KINDS: readonly GuestKind[] = Object.values(MARKS);

type Loose = { readonly [k: string]: unknown };
const loose = (v: unknown): Loose => (typeof v === "object" && v !== null ? (v as Loose) : {});
const num = (v: unknown, lo: number, hi: number, or: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or;
const int = (v: unknown, lo: number, hi: number, or: number): number => Math.round(num(v, lo, hi, or));
const bool = (v: unknown, or: boolean): boolean => (typeof v === "boolean" ? v : or);
const ids = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < SIBLINGS))].sort((a, b) => a - b) : [];
const guests = (v: unknown): GuestKind[] => (Array.isArray(v) ? KINDS.filter((k) => v.includes(k)) : []);
const ease = (v: unknown): Difficulty => (v === "gentle" || v === "bare" || v === "late" ? v : "true");
const LONG = 360000;

/** A record from before there was a cellar: everything over it is one floor further up. */
function dugOut(found: unknown): unknown {
  const r = loose(found);
  const up = (v: unknown): unknown => (typeof v === "number" && v >= CELLAR ? v + 1 : v);
  const climb = typeof r.climb === "object" && r.climb !== null ? loose(r.climb) : null;
  const floors = Array.isArray(r.floors) ? (r.floors as unknown[]) : [];
  return {
    ...r, reached: up(r.reached), floors: [...floors.slice(0, CELLAR), 0, 0, ...floors.slice(CELLAR + 1)],
    climb: climb && { ...climb, from: up(climb.from), floor: up(climb.floor), duel: climb.floor === CELLAR ? false : climb.duel }
  };
}

/** Makes a whole record out of whatever was found. */
function mend(found: unknown, calm: boolean): Memory {
  const r = loose(found);
  const o = loose(r.options);
  const c = loose(r.climb);
  const e = loose(r.endings);
  const k = loose(r.learned);
  const b = loose(r.best);
  const top = FLOORS.length - 1;
  const settled = bool(o.calm, false) === calm;
  const moves = (v: unknown): boolean => (settled ? bool(v, !calm) : !calm);
  const best: Memory["best"] = {};
  for (const way of ["gentle", "true", "bare", "late"] as const) {
    const t = num(b[way], 0, LONG, 0);
    if (t > 0) best[way] = t;
  }
  const times = Array.isArray(r.floors) ? (r.floors as unknown[]) : [];
  const climb: Climb | null = typeof r.climb === "object" && r.climb !== null
    ? {
        from: int(c.from, 0, top, 0), floor: int(c.floor, 0, top, 0), ascent: int(c.ascent, 0, 9, 0), duel: bool(c.duel, false),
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
    learned: { bite: bool(k.bite, false), zip: bool(k.zip, false), clear: bool(k.clear, false), roll: bool(k.roll, false) },
    met: guests(r.met),
    bested: guests(r.bested),
    options: {
      music: int(o.music, 0, LOUD, LOUD), sound: int(o.sound, 0, LOUD, LOUD), voice: int(o.voice, 0, LOUD, LOUD),
      muted: bool(o.muted, false), shake: moves(o.shake), flashes: moves(o.flashes), hints: bool(o.hints, true), latch: bool(o.latch, false), calm
    }
  };
}

export class Save {
  data: Memory;
  /** The browser will not keep anything: when the window goes, so does all this. */
  refused = false;
  private calm: boolean;
  /** Scripts and jumps by URL play on a copy that is never written. */
  private store: Storage | null = null;
  /** The climb another window has put down since this one last did, or undefined if this one was last. */
  private elsewhere: Climb | null | undefined;

  constructor(calm: boolean, scratch = false) {
    this.calm = calm;
    let found: unknown = null;
    if (!scratch) {
      try {
        this.store = localStorage;
        const text = this.store.getItem(KEY);
        const box = loose(text ? JSON.parse(text) : null);
        if (box.v === VERSION) found = box.d;
        else if (box.v === 1) found = dugOut(box.d);
        else if (this.store.getItem("silk.muted") === "1") found = { options: { muted: true } };
      } catch {
        // A private window, or not JSON: play on without a past.
      }
    }
    this.data = mend(found, calm);
    if (!scratch) this.refused = !this.takes();
  }

  /** Whether the browser lets anything be put down, found out by putting back what was there. */
  private takes(): boolean {
    try {
      localStorage.setItem(KEY, localStorage.getItem(KEY) ?? "");
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Hears what another window of the game puts down, so that this one never puts
   * an older record over it. Floors, siblings, times and settings are shared at
   * once; which climb is the one to go on with stays with whoever last got somewhere.
   */
  listen(heard: () => void): void {
    if (!this.store) return;
    addEventListener("storage", (e) => {
      if (e.key !== KEY || !e.newValue) return;
      this.hear(e.newValue);
      heard();
    });
  }
  hear(text: string): void {
    let theirs: Memory;
    try {
      const box = loose(JSON.parse(text));
      if (box.v !== VERSION) return;
      theirs = mend(box.d, this.calm);
    } catch {
      return;
    }
    this.elsewhere = theirs.climb;
    Object.assign(this.data, theirs, { climb: this.data.climb });
  }
  /** Goes on with the climb the other window left, if there was one. */
  follow(): void {
    if (this.elsewhere === undefined) return;
    this.data.climb = this.elsewhere;
    this.elsewhere = undefined;
  }

  /** `here` when something has just happened on the climb in this window, which makes it the one to keep. */
  write(here = false): void {
    if (here) this.elsewhere = undefined;
    const d = this.elsewhere === undefined ? this.data : { ...this.data, climb: this.elsewhere };
    try {
      this.store?.setItem(KEY, JSON.stringify({ v: VERSION, d }));
    } catch {
      // Full or forbidden: nothing worth stopping for, but the menu says so.
      this.refused = true;
    }
  }

  /** Forgets the climbs and everyone in them. How you like your sound is not progress. */
  erase(): void {
    const { options } = this.data;
    this.data = mend({ options }, this.calm);
    this.write(true);
  }

  get finished(): boolean {
    return this.data.endings.let || this.data.endings.kept;
  }
}
