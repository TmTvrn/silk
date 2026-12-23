/**
 * What is on her mind, as far as it shows: how angry, how tired, what she is
 * looking at, whether she is talking, and what she does with herself when there
 * is nothing to do.
 */
import { clamp, damp } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import type { WeaverMode } from "../../sim/types.ts";
import { sideOf, tiredness, turnBetween } from "./anatomy.ts";
import type { Posture } from "./posture.ts";

/** She looks at the leg you are taking from her, and then at you. */
const NOTICES = 1.25;
const LOOKS_AT_YOU = 0.75;

export class Temper {
  /** 0 nothing against you, 1 about to hurt you. */
  menace = 0;
  /** How far the light has gone out of her eyes. */
  dim = 0;
  /** How open she is to being hurt. */
  gold = 0;
  blink = 0;
  /** Seconds of speech left: her jaws and palps move while it runs. */
  talk = 0;
  /** Washing her face, 1 to 0. */
  groom = 0;
  /** Raking you off her, 1 to 0. */
  rake = 0;
  private notice = 0;
  private noticed = 0;
  private cock = 0;
  private nextCock = 1;
  private nextBlink = 2;
  private nextGroom = 2.5;
  private hurts = 0;

  /** The leg she is looking at, if she is. */
  get staringAt(): number | null {
    return this.notice > LOOKS_AT_YOU ? this.noticed : null;
  }
  noticeLeg(i: number): void {
    this.notice = NOTICES;
    this.noticed = i;
  }

  /** What changes the moment she changes her mind. */
  enter(sim: Sim, was: WeaverMode | null, now: WeaverMode): void {
    if (was === "bitten" && sim.stats.hurts > this.hurts) this.rake = 1;
    this.hurts = sim.stats.hurts;
    if (now === "drop") this.talk = 0;
    if (now === "perch") {
      this.nextGroom = 2.2;
      this.nextCock = 0.6;
    }
  }

  update(sim: Sim, dt: number): void {
    const w = sim.weaver;
    const { mode } = w;
    const wind = sim.windingUp;
    const angry = (wind && wind !== "weave") || mode === "drop" || mode === "yank" || mode === "reel" || sim.clawing || this.rake > 0;
    const glare = this.notice > 0 && this.notice < LOOKS_AT_YOU ? 0.75 : 0;
    const menace = angry ? 1 : Math.max(glare, mode === "wake" ? 0.7 : mode === "bitten" ? 0.35 : 0);
    this.menace += (menace - this.menace) * damp(menace > this.menace ? (sim.clawing ? 22 : 13) : 5, dt);
    const dim = mode === "stagger" ? 0.75 : mode === "hang" || mode === "slip" ? 0.3 : 0;
    this.dim += (dim - this.dim) * damp(6, dt);
    const gold = sim.exposed ? 1 : wind === "spit" ? 0.55 * (w.modeTime / w.modeLength) : wind === "weave" ? 0.8 : 0;
    this.gold += (gold - this.gold) * damp(8, dt);
    this.talk = Math.max(0, this.talk - dt);
    this.notice = Math.max(0, this.notice - dt);
    this.rake = Math.max(0, this.rake - dt * 3.6);
    this.fidget(mode === "perch", tiredness(sim), dt);
  }

  private fidget(idle: boolean, tired: number, dt: number): void {
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.nextBlink = 1.6 + Math.random() * 4;
      this.blink = 1;
    }
    this.blink = Math.max(0, this.blink - dt * (7 - 4.5 * tired));

    this.nextGroom -= dt;
    if (idle && this.nextGroom < 0) {
      this.groom = 1;
      this.nextGroom = 5 + Math.random() * 3;
    }
    this.groom = idle ? Math.max(0, this.groom - dt / 2.1) : 0;
    // Head on one side, then the other: she has all night.
    this.nextCock -= dt;
    if (this.nextCock < 0) {
      this.nextCock = 1.2 + Math.random() * 2.2;
      this.cock = (this.cock > 0 ? -1 : 1) * (0.14 + Math.random() * 0.24);
    }
  }

  /** Turns her head to what she is attending to. */
  turnHead(posture: Posture, sim: Sim, t: number, dt: number): void {
    const { mode } = sim.weaver;
    const quick = this.notice > 0 || mode === "bitten" ? 15 : mode === "perch" ? 5 : 8;
    posture.head += (this.look(posture, sim, t) - posture.head) * damp(quick, dt);
  }

  private look(posture: Posture, sim: Sim, t: number): number {
    const { weaver: w, larva: l } = sim;
    if (w.mode === "sleep") return 0;
    if (this.staringAt !== null) return sideOf(this.staringAt) * 0.75;
    const you = clamp(turnBetween(posture.roll, Math.atan2(l.x - w.x, w.y - l.y)) * 0.5, -0.4, 0.4);
    switch (w.mode) {
      case "perch":
        return you * 0.8 + this.cock;
      case "weave":
        return -sim.mind.weaveFrom * 0.6;
      case "weaveWindup":
        return sim.mind.weaveFrom * 0.3 + Math.sin(t * 7) * 0.08;
      case "bitten":
        return Math.sin(t * 21) * 0.24;
      case "stagger":
        return Math.sin(t * 5) * 0.3;
      case "kept":
        return this.cock * 0.6;
      default:
        return you;
    }
  }

  /** How far her jaws are open on a word. */
  jaw(t: number): number {
    if (this.talk <= 0) return 0;
    return Math.max(0, Math.sin(t * 13) * 0.6 + Math.sin(t * 8.3 + 1) * 0.6) * Math.min(1, this.talk * 2) * (Math.sin(t * 1.9) > -0.6 ? 1 : 0);
  }
}
