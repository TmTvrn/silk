/**
 * What is on her mind, as far as it shows: how angry, how tired, how open to
 * being hurt, whether she is talking, and what she does with herself when there
 * is nothing to do. What she is looking at is in attention.ts.
 */
import { clamp01, damp } from "../../shared/math.ts";
import type { Sim } from "../../sim/sim.ts";
import type { WeaverMode } from "../../sim/types.ts";
import { isLast } from "../../sim/weaver/last.ts";
import { onThree } from "../../sim/weaver/moves.ts";
import { tiredness } from "./anatomy.ts";
import type { Manner } from "./manners.ts";
import { MANNERS, washes } from "./manners.ts";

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
  /** Seconds of speech left: her jaws and palps move while it runs. */
  talk = 0;
  /** What she is busy with, and how many seconds into it she is. */
  manner: Manner | null = null;
  mannerTime = 0;
  /** Raking you off her, 1 to 0. */
  rake = 0;
  /** Having you by the claws, 1 to 0. */
  snatch = 0;
  private notice = 0;
  private noticed = 0;
  private nextManner = 1;
  private mannersShown = 0;
  private nextBlink = 2;
  private blinkTime = 9;
  private blinkLength = 0.2;
  private hurts = 0;

  /** The leg she is looking at, if she is. */
  get staringAt(): number | null {
    return this.notice > LOOKS_AT_YOU ? this.noticed : null;
  }
  get startled(): boolean {
    return this.notice > 0;
  }
  /** Eyes wide, at you. */
  startle(): void {
    this.notice = LOOKS_AT_YOU;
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
      this.nextManner = 1.1;
      this.mannersShown = 0;
    } else this.manner = null;
    // A slow one when she arrives, and as she catches herself.
    if (now === "perch" || now === "dropped" || now === "hang") this.shut(0.6);
  }

  update(sim: Sim, dt: number): void {
    const w = sim.weaver;
    const { mode } = w;
    const wind = sim.windingUp;
    const wideOpen = onThree(sim);
    const angry = (wind && wind !== "weave" && wind !== "waltz") || mode === "drop" || mode === "yank" || mode === "embrace" || mode === "reel" || sim.clawing || this.rake > 0;
    // On the last floors she looks at what you have done, and there is no anger in it.
    const spent = isLast(sim) || sim.phase === "cut" || sim.phase === "fall";
    const glare = !spent && this.notice > 0 && this.notice < LOOKS_AT_YOU ? 0.75 : 0;
    const menace = angry ? 1 : Math.max(glare, wind === "waltz" && !wideOpen ? 0.45 : mode === "slack" ? 0.5 : mode === "wake" ? 0.7 : mode === "bitten" ? 0.35 : 0);
    this.menace += (menace - this.menace) * damp(menace > this.menace ? (sim.clawing ? 22 : 13) : 5, dt);
    const dim = mode === "stagger" ? 0.75 : mode === "dropped" ? 0.3 : mode === "hang" || mode === "slip" ? 0.3 : mode === "basks" ? 0.2 : 0;
    this.dim += (dim - this.dim) * damp(6, dt);
    const gold = sim.exposed || wideOpen || mode === "reaches" ? 1 : mode === "braced" ? 0.45 : wind === "spit" ? 0.55 * (w.modeTime / w.modeLength) : wind === "weave" ? 0.8 : 0;
    this.gold += (gold - this.gold) * damp(wind === "waltz" ? 20 : 8, dt);
    this.talk = Math.max(0, this.talk - dt);
    this.notice = Math.max(0, this.notice - dt);
    this.rake = Math.max(0, this.rake - dt * 3.6);
    this.snatch = Math.max(0, this.snatch - dt * 2.4);
    this.keepBusy(sim, dt);
    this.blink(tiredness(sim), mode === "perch", dt);
  }

  private keepBusy(sim: Sim, dt: number): void {
    if (sim.weaver.mode !== "perch") return;
    if (this.manner) {
      this.mannerTime += dt;
      if (this.mannerTime < this.manner.length) return;
      this.manner = null;
      this.nextManner = 2.6 + Math.random() * 3;
      return;
    }
    this.nextManner -= dt;
    if (this.nextManner > 0) return;
    // The business of the floor first; after that she washes her face in between, if she has anything to do it with.
    const washer = (sim.weaver.legHp[0] as number) > 0 || (sim.weaver.legHp[4] as number) > 0;
    this.manner = washer && this.mannersShown % 2 === 1 ? washes : MANNERS[sim.floor] ?? null;
    this.mannersShown++;
    this.mannerTime = 0;
  }

  private shut(length: number): void {
    this.blinkTime = 0;
    this.blinkLength = length;
  }
  private blink(tired: number, idle: boolean, dt: number): void {
    this.blinkTime += dt;
    this.nextBlink -= dt;
    if (this.nextBlink > 0) return;
    this.nextBlink = 1.8 + Math.random() * 4.4;
    // Now and then a long one, when there is nothing to be afraid of.
    this.shut(idle && Math.random() < 0.4 ? 0.75 : 0.17 + 0.2 * tired);
  }
  /** How far shut one of her eyes is: they do not all go at once. `late` is how far down the row it is. */
  lid(late: number): number {
    const u = clamp01((this.blinkTime - late * 0.05) / this.blinkLength);
    return Math.sin(u * Math.PI) ** 0.6;
  }

  /** How far her jaws are open on a word. */
  jaw(t: number): number {
    if (this.talk <= 0) return 0;
    return Math.max(0, Math.sin(t * 13) * 0.6 + Math.sin(t * 8.3 + 1) * 0.6) * Math.min(1, this.talk * 2) * (Math.sin(t * 1.9) > -0.6 ? 1 : 0);
  }
}
