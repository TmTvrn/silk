/**
 * What the hotel is made of, as far as hue and shine go. How light a thing is
 * comes from the paint (`Ink.a`); these only say which way its colour leans, so a
 * wall can change its mind about being plum without changing its values.
 *
 * Gold, red and bone belong to the fight. Nothing here is allowed to be a clean
 * version of any of them: brass is old, copper is rosy, linen is cool or grey.
 */
export interface Pigment {
  css: string;
  /** The same as three numbers, for something that fades out. */
  rgb: string;
}

const byte = (v: number): number => Math.round(Math.max(0, Math.min(1, v)) * 255);

/** Red and blue are kept as they are next to green, and shine in green's place. */
export const pigment = (r: number, g: number, b: number, gloss = 0): Pigment => {
  const rgb = `${byte(r / g / 2)},${byte(gloss)},${byte(b / g / 2)}`;
  return { css: `rgb(${rgb})`, rgb };
};

export const PLAIN = pigment(1, 1, 1);

// Stone, plaster, wood.
export const SLATE = pigment(0.86, 0.95, 1.08, 0.12);
export const MARBLE = pigment(0.74, 1, 1.02, 0.6);
export const MARBLE_ROSE = pigment(1.12, 0.92, 0.96, 0.6);
export const LIME = pigment(1, 1, 0.98, 0.05);
export const SOOT = pigment(0.98, 0.95, 1.05);
export const DAMP = pigment(0.84, 1, 0.94, 0.45);
export const MOSS = pigment(0.84, 1, 0.52, 0.1);
export const OAK = pigment(1.2, 0.94, 0.7, 0.2);
export const WALNUT = pigment(1.24, 0.88, 0.74, 0.3);
/** Glazed tile: washed every night, for years. */
export const GLAZE = pigment(0.9, 1.02, 0.94, 0.7);
export const TERRACOTTA = pigment(1.3, 0.88, 0.74, 0.4);

// Metal.
export const BRASS = pigment(1.16, 0.97, 0.68, 0.9);
/** Gold leaf, after all that breathing on it. */
export const GILT = pigment(1.12, 0.96, 0.78, 0.8);
export const COPPER = pigment(1.34, 0.86, 0.72, 0.95);
export const VERDIGRIS = pigment(0.66, 1.04, 0.9, 0.3);
export const IRON = pigment(0.92, 0.96, 1.1, 0.55);
export const ZINC = pigment(0.9, 1, 1.08, 0.7);
export const RUST = pigment(1.34, 0.84, 0.66, 0.08);

// Cloth, paper, thread.
export const LINEN = pigment(1.03, 1, 0.92);
export const BLUING = pigment(0.8, 0.98, 1.24);
export const SILK = pigment(1.04, 1, 0.94, 0.4);
export const SHELL = pigment(1.2, 0.92, 0.9);
export const LEAF = pigment(1.24, 0.92, 0.62);

// Light behind something.
export const DAY = pigment(0.96, 1.02, 1.12, 0.2);
export const GLASS = pigment(0.8, 1.04, 0.98, 0.9);
