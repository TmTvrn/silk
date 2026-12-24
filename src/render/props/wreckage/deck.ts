/** The roof of whatever is coming up, and nothing about that is for standing on. */
import { quirk } from "./ironwork.ts";

/** Everything that stands on it, point up. Some of it is out of the kitchen drawer, unless it is the lift itself. */
export function deckBarbs(y: number, lean: number, real: boolean, each: (x: number, y: number, a: number, len: number, hook: number, knife: boolean) => void): void {
  for (let i = 0; i < 27; i++) {
    const knife = !real && i % 3 === 0;
    each(-9.2 + i * 0.708, y - 0.55 + lean * (i / 13 - 1), 1.5708 + (quirk(7, i) - 0.5) * 1.3, 0.72 + quirk(8, i) * 0.55, (quirk(9, i) - 0.5) * 0.9, knife);
  }
}
