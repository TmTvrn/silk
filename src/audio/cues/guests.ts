/** The guests, as they are heard: each has a voice of its own for noticing you, for warning you, and for losing. */
import type { EventOf } from "../../sim/events.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Deed, GuestKind } from "../../sim/types.ts";
import type { Sounds } from "../sounds/sounds.ts";
import type { Cues } from "./cues.ts";

/** `pan` is which side of the shaft it is on. */
type Voice = (s: Sounds, pan: number, sim: Sim) => void;

/** So many small dry knocks, `gap` seconds apart. */
function patter(s: Sounds, n: number, gap: number, pitch: number, peak: number, pan: number): void {
  for (let i = 0; i < n; i++) s.hiss("bandpass", pitch * (1 + 0.15 * (i % 2)), pitch * 0.7, 7, 0.02, peak, { attack: 0.001, after: i * gap, wet: 0.2, pan });
}
/** Cloth going. */
const rip: Voice = (s, pan) => {
  s.hiss("bandpass", 900, 4200, 1.6, 0.42, 0.5, { attack: 0.02, wet: 0.25, pan });
  patter(s, 9, 0.035, 3200, 0.35, pan);
};
/** His bell. The second and third are each a little higher, and in more of a hurry. */
const ding = (s: Sounds, pan: number, semi: number, peak = 0.5): void => {
  s.ring("bell", semi, peak, { wet: 0.5, pan });
  s.hiss("bandpass", 5200, 4800, 9, 0.02, 0.5, { attack: 0.001, wet: 0.1, pan });
};
/** Iron slats running along a rail. */
const slats = (s: Sounds, pan: number, n: number, up: boolean): void => {
  for (let i = 0; i < n; i++) s.hiss("bandpass", (up ? 1100 : 1700) + (up ? 1 : -1) * i * 90, 900, 9, 0.025, 0.3, { attack: 0.001, after: i * 0.032, wet: 0.35, pan });
};

const VOICES: { readonly [K in GuestKind]?: { readonly [D in Deed]?: Voice } } = {
  silverfish: {
    stirs: (s, pan) => patter(s, 7, 0.03, 4200, 0.35, pan),
    acts: (s, pan) => patter(s, 3, 0.045, 2300, 0.6, pan),
    foiled: (s, pan) => s.tone("triangle", 1500, 260, 0.35, 0.22, { wet: 0.4, pan })
  },
  shears: {
    stirs: (s, pan) => s.hiss("bandpass", 1500, 2600, 8, 0.25, 0.4, { attack: 0.08, wet: 0.3, pan }),
    warns: (s, pan) => s.hiss("bandpass", 2400, 5200, 7, 0.4, 0.5, { attack: 0.35, wet: 0.2, pan }),
    acts(s, pan) {
      s.hiss("bandpass", 5200, 3400, 9, 0.05, 0.9, { attack: 0.001, wet: 0.3, pan });
      s.ring("box", 26, 0.2, { wet: 0.3, pan });
    },
    foiled(s, pan) {
      s.hiss("bandpass", 3000, 900, 5, 0.3, 0.5, { attack: 0.002, wet: 0.4, pan });
      s.ring("box", 14, 0.25, { after: 0.06, pan });
    }
  },
  bellhop: {
    // Somebody rang.
    stirs(s, pan) {
      ding(s, pan, 17, 0.35);
      patter(s, 10, 0.06, 1500, 0.4, pan);
    },
    warns: (s, pan, sim) => ding(s, pan, 19 + 2 * (Math.floor(sim.time * 2) % 2)),
    acts(s, pan) {
      for (const n of [7, 14, 19, 26]) s.ring("bell", n, 0.5, { wet: 0.9, pan });
      s.tone("sine", 190, 34, 0.6, 0.9, { wet: 0.5, pan });
      s.hiss("lowpass", 5200, 240, 0.8, 0.45, 0.8, { attack: 0.001, wet: 0.5, pan });
    },
    // Whee.
    bumped(s, pan) {
      s.tone("triangle", 420, 1300, 0.35, 0.22, { wet: 0.4, pan });
      ding(s, pan, 24, 0.3);
    }
  },
  lodger: {
    stirs: (s, pan) => patter(s, 4, 0.09, 700, 0.5, pan),
    warns(s, pan) {
      s.hiss("bandpass", 380, 1200, 1.2, 0.35, 0.4, { attack: 0.06, wet: 0.2, pan });
    },
    acts: (s, pan) => patter(s, 6, 0.028, 900, 0.8, pan),
    foiled: (s, pan) => s.tone("triangle", 520, 140, 0.4, 0.35, { wet: 0.4, pan }),
    // Off to complain at the desk.
    leaves: (s, pan) => patter(s, 9, 0.07, 620, 0.4, pan)
  },
  maitre: {
    stirs: (s, pan) => s.ring("celeste", 22, 0.2, { pan }),
    acts(s, pan) {
      s.hiss("bandpass", 1400, 6200, 2.4, 0.09, 0.9, { attack: 0.004, wet: 0.2, pan });
      s.hiss("bandpass", 6200, 3000, 9, 0.05, 0.7, { attack: 0.001, after: 0.08, wet: 0.4, pan });
    },
    // A sniff, and one small bell for somebody to see to it.
    outdone(s, pan) {
      s.hiss("bandpass", 900, 2600, 3, 0.16, 0.35, { attack: 0.08, wet: 0.3, pan });
      s.ring("celeste", 31, 0.2, { after: 0.3, pan });
    },
    foiled(s, pan) {
      // A tray, and what was on it.
      for (let i = 0; i < 6; i++) s.ring("box", 24 + ((i * 5) % 9), 0.2, { after: i * 0.07, pan });
    }
  },
  snail: {
    stirs: (s, pan) => s.tone("sine", 130, 96, 0.5, 0.4, { wet: 0.4, pan }),
    // His hat, coming down after him; and he is, on the whole, delighted.
    outdone(s, pan) {
      s.tone("sine", 200, 330, 0.18, 0.4, { wet: 0.4, pan });
      s.tone("sine", 330, 300, 0.4, 0.4, { after: 0.2, wet: 0.4, pan });
    },
    // Well! Really.
    bumped(s, pan) {
      s.tone("sine", 150, 250, 0.16, 0.55, { wet: 0.4, pan });
      s.tone("sine", 260, 120, 0.4, 0.5, { after: 0.17, wet: 0.4, pan });
      s.hiss("lowpass", 700, 200, 1, 0.7, 0.45, { attack: 0.05, wet: 0.3, pan });
    }
  },
  longGuest: {
    warns: (s, pan) => patter(s, 14, 0.07, 480, 0.5, pan),
    acts: (s, pan) => patter(s, 40, 0.055, 560, 0.55, pan * 0.4)
  },
  grabber: {
    stirs: (s, pan) => s.tone("triangle", 900, 1200, 0.1, 0.16, { wet: 0.4, pan }),
    acts: (s, pan) => s.hiss("bandpass", 600, 1400, 3, 0.16, 0.5, { attack: 0.02, wet: 0.3, pan }),
    foiled: (s, pan) => s.tone("triangle", 1100, 400, 0.3, 0.2, { wet: 0.5, pan })
  },
  sleeper: {
    // A breath that was going to be a snore, and is not.
    stirs(s, pan) {
      s.hiss("bandpass", 380, 620, 4, 0.4, 0.4, { attack: 0.3, wet: 0.4, pan });
      s.ring("box", 17, 0.16, { after: 0.4, pan });
    },
    acts: (s, pan) => s.tone("triangle", 380, 620, 0.3, 0.3, { wet: 0.5, pan }),
    foiled: (s, pan) => s.hiss("bandpass", 620, 260, 3, 0.6, 0.3, { attack: 0.1, wet: 0.5, pan })
  },
  riser: {
    acts(s, pan) {
      [12, 19, 24].forEach((n, i) => s.ring("celeste", n, 0.24, { after: i * 0.09, pan }));
      s.hiss("bandpass", 500, 1500, 1, 0.8, 0.2, { attack: 0.3, wet: 0.6, pan });
    }
  },
  gate: {
    stirs: (s, pan) => slats(s, pan, 5, true),
    acts(s, pan) {
      slats(s, pan, 8, true);
      s.ring("bell", 12, 0.16, { after: 0.2, wet: 0.5, pan });
    },
    warns(s, pan) {
      slats(s, pan, 7, false);
      s.tone("sine", 130, 60, 0.2, 0.5, { after: 0.2, wet: 0.4, pan });
    }
  },
  sheet: { stirs: (s, pan) => s.hiss("bandpass", 1200, 2600, 2, 0.8, 0.3, { attack: 0.1, wet: 0.2, pan }), foiled: rip },
  cloth: {
    stirs(s, pan) {
      for (let i = 0; i < 8; i++) s.hiss("bandpass", 520 + (i % 2) * 260, 400, 6, 0.03, 0.45, { attack: 0.001, after: i * 0.33, wet: 0.3, pan });
    },
    acts: (s, pan) => s.tone("sine", 110, 64, 0.2, 0.5, { wet: 0.4, pan }),
    foiled: rip
  },
  kettle: {
    warns(s, pan) {
      s.tone("sine", 900, 2350, 0.95, 0.3, { wet: 0.4, pan });
      s.tone("sine", 908, 2390, 0.95, 0.2, { wet: 0.4, pan });
      s.hiss("bandpass", 2400, 5200, 1.4, 0.95, 0.4, { attack: 0.7, wet: 0.3, pan });
    },
    acts: (s) => {
      s.hiss("lowpass", 6200, 900, 0.7, 0.9, 1, { attack: 0.01, wet: 0.5 });
    }
  },
  chandelier: {
    warns: (s) => {
      for (const n of [24, 28]) s.ring("celeste", n, 0.12, { after: n === 28 ? 0.03 : 0 });
    },
    acts: (s) => {
      [31, 36, 40].forEach((n, i) => s.ring("celeste", n, 0.24, { after: i * 0.02 }));
    },
    bumped(s, pan) {
      for (let i = 0; i < 9; i++) s.ring("box", 26 + ((i * 7) % 13), 0.24, { after: i * 0.03, pan });
    }
  },
  cradles: { acts: (s, pan) => [0, 0.32, 0.6].forEach((after) => { s.hiss("bandpass", 460, 300, 9, 0.12, 0.45, { attack: 0.03, after, wet: 0.35, pan }); }) },
  letter: {
    warns: (s, pan) => patter(s, 6, 0.06, 3600, 0.4, pan),
    acts: (s) => {
      s.bowed(-5, 0.7, 0.09, 2600, 0.02, 0.2);
    }
  }
};

/** And what one of them does to another, on top of whatever that one says about it. */
const BETWEEN: Readonly<Partial<Record<`${GuestKind} by ${GuestKind}`, Voice>>> = {
  // Something small, dropped in something hot.
  "silverfish by kettle"(s, pan) {
    s.hiss("highpass", 7200, 3600, 1, 0.7, 0.6, { attack: 0.004, wet: 0.3, pan });
    s.tone("triangle", 700, 2100, 0.16, 0.3, { wet: 0.4, pan });
    s.tone("triangle", 2100, 900, 0.5, 0.2, { after: 0.16, wet: 0.5, pan });
  },
  // Snip. And then a very small gasp.
  "sheet by shears"(s, pan) {
    s.hiss("bandpass", 6400, 2600, 6, 0.09, 1, { attack: 0.001, wet: 0.5, pan });
    s.ring("box", 33, 0.3, { after: 0.02, wet: 0.5, pan });
    s.hiss("bandpass", 900, 1900, 5, 0.22, 0.45, { attack: 0.15, after: 0.45, wet: 0.3, pan });
  },
  // Ahh.
  "maitre by chandelier": (s, pan) => [24, 28, 31].forEach((n, i) => { s.ring("celeste", n, 0.18, { after: i * 0.07, wet: 0.6, pan }); }),
  // Heels together.
  "maitre by snail"(s, pan) {
    for (const after of [0, 0.03]) s.hiss("bandpass", 1900, 1100, 9, 0.03, 0.6, { attack: 0.001, after, wet: 0.3, pan });
  },
  // Slats, on tweed.
  "lodger by gate": (s, pan) => slats(s, pan, 6, false)
};

/** Out of the picture is out of mind. */
const HEARD = 24;

export const GUEST_CUES: Cues = {
  guest(e: EventOf<"guest">, { s }, sim) {
    if (Math.abs(e.y - sim.larva.y) > HEARD) return;
    const pan = Math.max(-0.7, Math.min(0.7, e.x / ARENA.HALF_WIDTH));
    VOICES[e.kind]?.[e.deed]?.(s, pan, sim);
    if (e.by) BETWEEN[`${e.kind} by ${e.by}`]?.(s, pan, sim);
  },
  guard(e, { s }) {
    // Two edges, touched together over your head.
    s.hiss("bandpass", 3900, 3100, 9, 0.035, 0.6, { attack: 0.001, wet: 0.35, pan: e.side * 0.5 });
    s.tone("triangle", 185, 170, 0.09, 0.3, { wet: 0.3, pan: e.side * 0.5 });
  },
  caught(e, { s }) {
    s.clip("stick", 0.8, { rate: 0.7, wet: 0.3 });
    s.hiss("bandpass", 1500, 420, 1.4, 0.2, 0.7, { attack: 0.004, wet: 0.3, pan: e.side * 0.5 });
    s.tone("sine", 240, 110, 0.16, 0.6, { wet: 0.3 });
  },
  ledge(_e, { s }) {
    // Somebody has left a lamp on for you.
    [7, 12, 16].forEach((n, i) => s.ring("celeste", n + 12, 0.2, { after: i * 0.12 }));
  }
};
