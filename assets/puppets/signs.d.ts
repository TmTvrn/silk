export type Sign = "H" | "O" | "T" | "E" | "L" | "M" | "R" | "I";
/** The strokes of each letter: points from 0 to 1, y from the foot up. */
export const STROKES: Readonly<Record<Sign, readonly (readonly (readonly [number, number])[])[]>>;
export const WORD: string;
