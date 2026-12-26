/** One lullaby in D minor, eight bars long, and what goes under it. Semitones from D3. */

type Bar = readonly (readonly [beat: number, semi: number])[];
export type Chord = readonly [number, number, number];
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
/** The same with how many beats each is held: what somebody hums who has hummed it every night. */
export const TUNE_LINE: readonly { semi: number; beats: number }[] = TUNE.flatMap((b) => b.map(([beat, semi], i) => ({ semi, beats: (b[i + 1]?.[0] ?? 3) - beat })));
/** The note each bar begins on. */
export const firstNote = (bar: number): number => TUNE[bar]?.[0]?.[1] ?? 0;

/** What is under a bar, and the note of the tune on this beat of it, if there is one. */
export function barAt(bar: number, tick: number, meter: 3 | 4, major: boolean): { tune: number | null; chord: Chord; root: number } {
  const chord = (major ? MORNING_CHORDS : CHORDS)[bar] as Chord;
  const root = (major ? MORNING_ROOTS : ROOTS)[bar] as number;
  if (tick % 4 !== 0) return { tune: null, chord, root };
  const beat = tick / 4;
  // Four in a bar: the first note is held a beat longer.
  const b = meter === 3 || beat === 0 ? beat : beat === 1 ? -1 : beat - 1;
  const notes = (major ? MORNING : TUNE)[bar] as Bar;
  return { tune: notes.find(([x]) => x === b)?.[1] ?? null, chord, root };
}
