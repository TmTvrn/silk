/**
 * What you hear when there is nothing else to hear: your own heart, the thread
 * creaking in your hands, and how hot it is getting. All of it says how near you
 * are to being found out.
 */
import { isDark, isListening } from "../../sim/hush.ts";
import type { Sim } from "../../sim/sim.ts";
import { CUT, FALL, LINE } from "../../sim/tuning.ts";
import { isLast, sunBears } from "../../sim/weaver/last.ts";
import type { Desk } from "../desk.ts";
import { creak } from "./catches.ts";
import type { Sounds } from "./sounds.ts";

/** Everything has stopped, and she is about to listen, or is. If a beam has had you meanwhile, there is nobody left to be quiet for. */
export const holdsBreath = (sim: Sim): boolean => sim.act === "fight" && sim.larva.state !== "dead" && isDark(sim) && (sim.weaver.mode === "stops" || isListening(sim));

export class Nerves {
  private readonly s: Sounds;
  /** Day on something small and damp; or a wall going by under your hands. */
  private readonly singe: GainNode;
  private readonly heat: BiquadFilterNode;
  private nextBeat = 0;
  private nextCreak = 0;
  private nextHand = 0;

  constructor(desk: Desk, s: Sounds) {
    this.s = s;
    const c = desk.ctx;
    const air = c.createBufferSource();
    air.buffer = desk.noise;
    air.loop = true;
    this.heat = c.createBiquadFilter();
    this.heat.type = "bandpass";
    this.heat.Q.value = 1.6;
    this.singe = c.createGain();
    this.singe.gain.value = 0;
    air.connect(this.heat).connect(this.singe);
    desk.send(this.singe, "sfx", 0.15);
    air.start();
  }

  update(sim: Sim, heard: boolean, now: number): void {
    const { larva: l } = sim;
    const day = heard && isLast(sim) && sim.plan.last === "shade" ? sim.last.sun / sunBears(sim) : 0;
    const wall = heard && sim.phase === "fall" && l.state === "cling" ? 0.35 + 0.65 * l.tension : 0;
    this.singe.gain.setTargetAtTime(day * day * 0.4 + wall * 0.7, now, 0.05);
    this.heat.frequency.setTargetAtTime(wall > 0 ? 700 + 2300 * l.tension : 3600 + 3000 * day, now, 0.06);
    if (!heard) return;
    if (holdsBreath(sim)) this.inTheDark(sim, now);
    if (sim.phase === "cut") this.handOverHand(sim, now);
  }

  /** Lub, dub; and faster, the tighter the line you are holding. */
  private inTheDark({ larva: l }: Sim, now: number): void {
    const k = l.state === "cling" ? Math.min(1, l.tension / LINE.TAUT) : 0;
    if (now > this.nextBeat) {
      this.nextBeat = now + 0.86 - 0.42 * k;
      this.s.tone("sine", 86, 40, 0.13, 0.55, { wet: 0 });
      this.s.tone("sine", 74, 36, 0.12, 0.36, { after: 0.17, wet: 0 });
      // The part of it that a small speaker can say.
      this.s.hiss("lowpass", 420, 160, 1, 0.06, 0.22, { attack: 0.004, wet: 0 });
    }
    if (k > 0.12 && now > this.nextCreak) {
      this.nextCreak = now + 0.36 - 0.28 * k;
      creak(this.s, k);
    }
  }

  /** She is coming up it, one hand and then the next, and is not in a hurry. */
  private handOverHand({ cut }: Sim, now: number): void {
    if (cut.left <= 0 || cut.near < 0.04 || now < this.nextHand) return;
    this.nextHand = now + 0.62 - 0.24 * cut.near;
    this.s.hiss("bandpass", 420 + 700 * cut.near, 300, 7, 0.09, 0.2 + 0.4 * cut.near, { attack: 0.02, wet: 0.35, pan: Math.random() * 0.5 - 0.25 });
  }
}

/** How much wind there is in your ears, all the way down. */
export const windOf = (sim: Sim): number => (sim.phase === "fall" ? Math.min(1, sim.falling.speed / FALL.SPEED) * (0.55 + 0.35 * (sim.falling.fallen / FALL.DISTANCE)) : 0);
/** Strands gone from her line, 0 to 1. */
export const frayed = ({ cut }: Sim): number => 1 - cut.left / CUT.STRANDS;
