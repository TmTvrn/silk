/** The light of a place: everything the shaders need to know about the hour and the floor. */
import type { Rgb } from "./colour.ts";
import { mix3 } from "./colour.ts";

export interface Mood {
  /** What comes down the shaft from above. */
  moon: Rgb;
  /** What reaches the shadows. Never the same hue as the light, or they are only holes. */
  ambient: Rgb;
  /** The air overhead: whatever is far off turns to this. */
  fog: Rgb;
  /** The air at the bottom of the picture, and the light that comes back up out of it. */
  low: Rgb;
  /** What the lamps give. */
  warm: Rgb;
  lamps: number;
  rays: number;
  exposure: number;
}

/** Moves one mood `k` of the way to another. */
export function easeMood(mood: Mood, to: Mood, k: number): void {
  mood.moon = mix3(mood.moon, to.moon, k);
  mood.ambient = mix3(mood.ambient, to.ambient, k);
  mood.fog = mix3(mood.fog, to.fog, k);
  mood.low = mix3(mood.low, to.low, k);
  mood.warm = mix3(mood.warm, to.warm, k);
  mood.lamps += (to.lamps - mood.lamps) * k;
  mood.rays += (to.rays - mood.rays) * k;
  mood.exposure += (to.exposure - mood.exposure) * k;
}
