/**
 * How a written line is spoken: when each word begins, and the syllables in it.
 * The page sets the words by this clock and the throat sings them by it, so
 * what you read and what you hear arrive together.
 */
export type Vowel = "a" | "e" | "i" | "o" | "u";

export interface Syllable {
  /** Seconds from the start of the line. */
  at: number;
  dur: number;
  vowel: Vowel;
  /** Said with some weight. */
  stress: boolean;
  /** Last before a pause: it falls. */
  fall: boolean;
}
export interface Word {
  text: string;
  at: number;
}
export interface Utterance {
  words: Word[];
  syllables: Syllable[];
  dur: number;
}

/** Little words nobody leans on. */
const LIGHT = new Set("a an and are at but by for in is it it's i'll i'm of on or than that that's the them there to was you you'll you're".split(" "));

/** `pace` is seconds to a plain syllable. */
export function utter(line: string, pace = 0.2): Utterance {
  const words: Word[] = [];
  const syllables: Syllable[] = [];
  let at = 0;
  for (const text of line.split(" ")) {
    words.push({ text, at });
    const bare = text.toLowerCase().replace(/[^a-z']/g, "");
    const light = LIGHT.has(bare);
    // A silent e at the end is not a syllable; a word always has at least one.
    const groups = bare.replace(/(?<=[a-z]{2})e$/, "").match(/[aeiouy]+/g) ?? ["a"];
    const stop = /[.?!]$/.test(text) ? 0.5 : /[,;:]$/.test(text) ? 0.26 : 0;
    groups.forEach((g, i) => {
      const last = i === groups.length - 1;
      const stress = !light && i === 0;
      const dur = pace * (light ? 0.72 : stress ? 1.12 : 0.9) * (last && stop ? 1.7 : 1);
      const ch = g[0] as string;
      const vowel: Vowel = ch === "y" ? "i" : (ch as Vowel);
      syllables.push({ at, dur, vowel, stress, fall: last && stop > 0 });
      at += dur;
    });
    at += stop + pace * 0.16;
  }
  return { words, syllables, dur: at };
}
