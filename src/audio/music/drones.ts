/** What never stops under the tune: three low notes, and the wind. */
import type { Desk } from "../desk.ts";
import { hz } from "../pitch.ts";
import type { Style } from "./floorStyles.ts";
import type { Part } from "./parts.ts";
import { PACE } from "./turnings.ts";

const LEVELS: Readonly<Record<Exclude<Part, "floor" | keyof typeof PACE>, number>> = { none: 0.022, sleep: 0.055, run: 0.12, hang: 0.05, fall: 0, dawn: 0, kept: 0.06 };

export class Drones {
  private readonly notes: { g: GainNode; f: BiquadFilterNode }[] = [];
  private readonly wind: { g: GainNode; f: BiquadFilterNode };

  constructor(desk: Desk) {
    const c = desk.ctx;
    const to = desk.channels.music.in;
    for (const [semi, pan, type] of [[-12, 0, "triangle"], [-11.94, -0.5, "sawtooth"], [-5, 0.5, "sawtooth"]] as const) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = hz(semi);
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 130;
      const g = c.createGain();
      g.gain.value = 0;
      const p = c.createStereoPanner();
      p.pan.value = pan;
      o.connect(f).connect(g).connect(p).connect(to);
      o.start();
      this.notes.push({ g, f });
    }
    const noise = c.createBufferSource();
    noise.buffer = desk.noise;
    noise.loop = true;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 320;
    f.Q.value = 1.4;
    const g = c.createGain();
    g.gain.value = 0.02;
    noise.connect(f).connect(g).connect(to);
    noise.start();
    this.wind = { g, f };
  }

  /** `quiet` is whether there is to be nothing at all. */
  update(part: Part, style: Style, heat: number, quiet: boolean, now: number): void {
    const turn = part in PACE ? PACE[part as keyof typeof PACE] : null;
    const level = quiet ? 0 : turn ? turn.drone : part === "floor" ? style.drone * (0.7 + heat * 0.25) : LEVELS[part as keyof typeof LEVELS];
    this.notes.forEach((d, i) => {
      d.g.gain.setTargetAtTime(level * (i ? 0.62 : 1), now, quiet ? 0.08 : part === "run" || part === "none" ? 0.35 : 1);
      d.f.frequency.setTargetAtTime(part === "floor" ? 230 + heat * 170 : 210, now, 1);
    });
    const wind = quiet ? 0 : turn ? turn.wind : part === "floor" ? style.wind : part === "fall" || part === "hang" ? 0.16 : part === "dawn" ? 0.05 : 0.02;
    const gust = 1 + 0.45 * Math.sin(now * 0.7) + 0.25 * Math.sin(now * 1.9 + 1);
    this.wind.g.gain.setTargetAtTime(wind * gust, now, quiet ? 0.1 : 0.5);
    this.wind.f.frequency.setTargetAtTime(330 + 1500 * wind * (0.5 + 0.5 * Math.sin(now * 0.43)), now, 0.4);
  }
}
