import type { BufferGeometry, Material, Texture } from "three";

/** One shape or several that go together, what they are painted with, and how many there is room for to begin with. */
export interface Piece {
  name: string;
  shapes: readonly BufferGeometry[];
  material: Material;
  room: number;
}
/** The sheets of colour and relief it is painted from: `NAME-c.webp` and `NAME-n.webp` in textures/art. */
export const SHEETS: readonly string[];
export function build(maps: (sheet: string) => readonly [colour: Texture, relief: Texture]): Piece[];
/** How many thorns' worth of beam there are in a picture, and how far apart those are on their sheet. */
export const TURNS: number;
export function turnStep(beam: string): number;
export const SLATS: number;
export const slatStep: number;
/** How far aside the tip of a thorn of length 1 is bent. */
export const BEND: number;
/** World units, of the pieces that are laid end to end. */
export const LONG: Readonly<Record<"track" | "cable" | "prow" | "hollow" | "rod" | "bar", number>>;
