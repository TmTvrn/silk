/** Every sound that takes time to make, made once: strings, bells, noise, and the room they are heard in. */
import { hz } from "./pitch.ts";

export type Struck = "string" | "celeste" | "box" | "bell";
/** The note each rendered sound was struck at. */
export const STRUCK_AT: Record<Struck, number> = { string: 0, celeste: 24, box: 24, bell: 19 };

const SR = 44100;

/** A tall brick shaft: long, dark tail. A room has to be built at the rate it is used at. */
export function shaftEcho(rate: number): AudioBuffer {
  const len = Math.floor(rate * 2.8);
  const ir = new AudioBuffer({ numberOfChannels: 2, length: len, sampleRate: rate });
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      lp += ((Math.random() * 2 - 1) * Math.pow(1 - u, 2.6) - lp) * (0.5 - 0.42 * u);
      d[i] = lp;
    }
  }
  return ir;
}

/** One plucked gut string (Karplus-Strong). */
function gut(): AudioBuffer {
  const buf = new AudioBuffer({ length: Math.floor(SR * 2.4), sampleRate: SR });
  const d = buf.getChannelData(0);
  const n = Math.round(SR / hz(0));
  const ring = new Float32Array(n);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp += (Math.random() * 2 - 1 - lp) * 0.42;
    ring[i] = lp;
  }
  let j = 0;
  for (let i = 0; i < d.length; i++) {
    const k = (j + 1) % n;
    const v = ring[j] as number;
    d[i] = v * Math.min(1, i / 40);
    ring[j] = (v * 0.52 + (ring[k] as number) * 0.48) * 0.9965;
    j = k;
  }
  return buf;
}

/** Struck metal: [ratio, strength, length] of each way it rings. */
function modes(semi: number, dur: number, attack: number, list: readonly (readonly [number, number, number])[]): AudioBuffer {
  const buf = new AudioBuffer({ length: Math.floor(SR * dur), sampleRate: SR });
  const d = buf.getChannelData(0);
  const f = hz(semi);
  const sum = list.reduce((a, [, k]) => a + k, 0);
  for (let i = 0; i < d.length; i++) {
    const t = i / SR;
    let v = 0;
    for (const [r, k, l] of list) v += k * Math.sin(6.28318 * f * r * t) * Math.exp((-5.5 * t) / (dur * l));
    d[i] = (v / sum) * Math.min(1, t / attack) * Math.min(1, (dur - t) * 20);
  }
  return buf;
}

/** Everything that takes time to make, made once. */
interface Stock {
  noise: AudioBuffer;
  struck: Record<Struck, AudioBuffer>;
}
let shelf: Stock | null = null;
/** Call it while nothing is happening, so that the first key press is not the one that waits. */
export function stock(): Stock {
  if (shelf) return shelf;
  const noise = new AudioBuffer({ length: SR * 2, sampleRate: SR });
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  shelf = {
    noise,
    struck: {
      string: gut(),
      // A felt hammer on a steel plate; a comb plucked by a pin; a brass cup.
      celeste: modes(24, 1.7, 0.004, [[1, 1, 1], [2.0, 0.12, 0.7], [3.98, 0.32, 0.35], [9.1, 0.07, 0.12]]),
      box: modes(24, 1.5, 0.001, [[1, 1, 1], [2.01, 0.2, 0.6], [5.42, 0.3, 0.22], [8.9, 0.14, 0.08]]),
      bell: modes(19, 3.4, 0.001, [[0.5, 0.18, 1], [1, 1, 0.8], [1.19, 0.4, 0.6], [2.0, 0.5, 0.45], [2.74, 0.3, 0.3], [4.1, 0.2, 0.18]])
    }
  };
  return shelf;
}
