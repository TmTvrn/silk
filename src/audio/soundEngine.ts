import type { SimEvent } from "../sim/events.ts";
import type { Sim } from "../sim/sim.ts";
import type { Utterance } from "../story/speech.ts";
import { utter } from "../story/speech.ts";
import type { Levels } from "./levels.ts";
import { LOUD } from "./levels.ts";
import { Orchestra } from "./orchestra.ts";

/**
 * The game's one door to its sound. Browsers only allow any after a gesture, so
 * there may be no orchestra yet, or ever: everything asked for until then is
 * remembered if it is a setting, and otherwise not heard.
 */
export class SoundEngine {
  muted = false;
  private levels: Levels = { music: LOUD, sound: LOUD, voice: LOUD };
  private orchestra: Orchestra | null = null;

  /** Call from every gesture. */
  unlock(): void {
    if (this.orchestra) {
      if (!document.hidden) this.resume();
      return;
    }
    try {
      this.orchestra = new Orchestra(new AudioContext({ latencyHint: "interactive" }), this.muted, this.levels);
    } catch {
      this.orchestra = null;
    }
  }
  suspend(): void {
    if (this.orchestra?.ctx.state === "running") void this.orchestra.ctx.suspend();
  }
  /** An iPhone has a word of its own for what a call does to it, so anything but playing will do. It may refuse until the next press. */
  resume(): void {
    const ctx = this.orchestra?.ctx;
    if (ctx && ctx.state !== "running" && ctx.state !== "closed") ctx.resume().catch(() => undefined);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.orchestra?.setMuted(m);
  }
  setLevels({ music, sound, voice }: Levels): void {
    this.levels = { music, sound, voice };
    this.orchestra?.setLevels(this.levels);
  }
  /** Lets a change of volume be heard. */
  sample(k: keyof Levels): void {
    if (k === "sound") this.orchestra?.s.pluck(12, 0.5, 6000);
    else if (k === "voice") this.orchestra?.voice.hers(utter("Hold on."), 0);
  }

  /** The menu, moving about. */
  tick(on: "move" | "pick" | "back"): void {
    const move = on === "move";
    this.orchestra?.s.pluck({ move: 12, pick: 19, back: 7 }[on], move ? 0.13 : 0.24, move ? 2600 : 3600, { wet: 0.35 });
  }
  /** Her line, in the rhythm of its words. */
  speak(u: Utterance): void {
    this.orchestra?.voice.hers(u, this.orchestra.broken, this.orchestra.where);
  }
  hush(): void {
    this.orchestra?.voice.hush();
  }
  /** One of the freed. */
  squeak(u: Utterance, id: number): void {
    this.orchestra?.voice.theirs(u, id);
  }

  on(event: SimEvent, sim: Sim): void {
    this.orchestra?.on(event, sim);
  }
  /** Called every frame, playing or not. `company` is how many of the freed are there to sing at the end. */
  update(sim: Sim, title: boolean, menu: boolean, company: number): void {
    this.orchestra?.update(sim, title, menu, company);
  }
}
