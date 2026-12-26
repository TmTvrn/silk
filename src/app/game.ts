import { SoundEngine } from "../audio/soundEngine.ts";
import type { Scene } from "../render/scene.ts";
import type { Save } from "../save/save.ts";
import { shuffled } from "../shared/shuffled.ts";
import type { SimEvent } from "../sim/events.ts";
import { SIBLINGS } from "../sim/floors.ts";
import { Sim } from "../sim/sim.ts";
import { DT } from "../sim/tuning.ts";
import type { Dir, Hurt } from "../sim/types.ts";
import { utter } from "../story/speech.ts";
import { LATE_ENDINGS, LATE_LOST } from "../story/late.ts";
import { ENDINGS, LOST, LOST_AT, LOST_COUNT, LOST_LAST, LOST_NEARLY, LOST_TO } from "../story/story.ts";
import { el } from "../ui/dom.ts";
import { Hints, holdAgain, holdEither } from "../ui/hints/hints.ts";
import { Lessons } from "../ui/hints/lessons.ts";
import { whereOf } from "../ui/hud/card.ts";
import { Hud } from "../ui/hud/hud.ts";
import type { MenuHost } from "../ui/menu/menu.ts";
import { Menu } from "../ui/menu/menu.ts";
import type { AfterwardsHost } from "./afterwards.ts";
import { Afterwards } from "./afterwards.ts";
import { rumbleFor } from "./haptics.ts";
import type { Input } from "./input.ts";
import { Interpolation } from "./interpolation.ts";
import { Latch } from "./latch.ts";
import { Narrator } from "./narrator.ts";
import { Pause } from "./pause.ts";
import { Progress } from "./progress.ts";
import { besideHer, besideYou, wallEdge } from "./staging.ts";

/** One more good throw, or two, and it would have been yours. */
const nearlyOff = ({ weaver: w, targetLeg, plan }: Sim): boolean => (w.legHp[targetLeg] ?? 0) <= plan.legHp * 0.2;

export interface Beginning {
  save: Save;
  /** The first climb, if none is waiting. */
  floor: number;
  seed: number;
}

/**
 * The game in front of the simulation: the title, the climb you are on, what is
 * shown and heard of it, and the menu over it. This is where they meet; what
 * each of them does is in its own file.
 */
export class Game {
  sim: Sim;
  readonly scene: Scene;
  readonly input: Input;
  readonly pause = new Pause();
  readonly progress: Progress;
  readonly narrator: Narrator;
  private readonly save: Save;
  private readonly sound = new SoundEngine();
  private readonly hud: Hud;
  private readonly hints: Hints;
  private readonly menu: Menu;
  private readonly after: Afterwards;
  private readonly between: Interpolation;
  private readonly nextLost = shuffled(LOST);
  private readonly nextLateLost = shuffled(LATE_LOST);
  private readonly nextLast = shuffled(LOST_LAST);
  /** What has already had the better of you, and been remarked on. */
  private readonly fellTo = new Set<string>();
  private seed: number;
  /** Waiting at the title for the first pull. */
  private title = true;
  private lastDir: Dir = 0;
  private killer: Hurt = "drop";
  /** What only the card explains, until it has. The gold words see to the rest. */
  private readonly untold = new Set<Hurt>(["brood", "spines", "reel"]);
  /** Seconds you have been holding on, at the end. */
  private holding = 0;

  constructor(scene: Scene, input: Input, { save, floor, seed }: Beginning) {
    this.scene = scene;
    this.input = input;
    this.save = save;
    this.seed = seed;
    this.progress = new Progress(save, floor);
    this.hints = new Hints(new Lessons(save));
    this.narrator = new Narrator(el("voices"), this.sound, scene, () => save.finished);
    this.narrator.before = (id) => save.data.freed.includes(id);
    this.sim = this.newSim();
    this.between = new Interpolation(this.sim);
    this.hud = new Hud(() => this.toggleMuted(), () => {
      this.sound.unlock();
      this.openMenu();
    });
    this.after = new Afterwards(this.endings());
    this.menu = new Menu(this.menuHost());

    this.sound.muted = save.data.options.muted;
    this.hud.setMuted(this.sound.muted);
    this.applyOptions();
    this.listen();
    this.hud.title(true, this.progress.climb.floor);
  }

  // ── Beginning, and beginning again ──────────────────────────────────────

  private newSim(how: { duel?: boolean; awake?: boolean } = {}): Sim {
    const { climb } = this.progress;
    this.narrator.late = climb.ease === "late";
    return new Sim(this.seed, { floor: climb.floor, ascent: climb.ascent, difficulty: climb.ease, freed: climb.freed, spare: this.progress.spare, ...how });
  }

  /** At the title, on a landing, or in the thick of it. */
  restart(toTitle: boolean, how: { duel?: boolean; awake?: boolean } = {}): void {
    this.progress.attempt();
    this.seed++;
    this.sim = this.newSim(how);
    this.scene.reset(this.sim);
    this.title = toTitle;
    if (!toTitle) this.scene.thread.straighten();
    this.after.clear();
    this.pause.clear();
    this.holding = 0;
    // The key that retries is also your first swing; the title waits for a fresh one.
    if (toTitle) this.input.clear();
    this.hud.begin();
    this.narrator.clear();
    this.hints.begin();
    this.hud.title(toTitle, this.progress.climb.floor);
    this.between.remember(this.sim);
  }
  /** Straight on to a landing, with no title first. */
  skipTitle(): void {
    this.title = false;
    this.scene.thread.straighten();
    this.hud.title(false);
    this.arrive(1);
  }
  /** A landing says its name, and she says her piece after `first` seconds. */
  arrive(first: number): void {
    const { floor } = this.sim;
    this.hud.sign.arrive(floor, this.hints.newSkin(floor));
    this.narrator.arrive(floor, first);
  }

  private toTitle(): void {
    this.closeMenu();
    this.progress.goHome();
    this.narrator.forget();
    this.restart(true);
  }
  /** The first pull on the line. */
  private setOff(): void {
    this.title = false;
    this.scene.thread.pull();
    this.hud.title(false);
    if (this.sim.act === "sleep") return;
    if (this.progress.climb.duel) this.sim.begin("duel");
    else {
      // Nothing has been climbed yet if you are only about to begin.
      if (this.progress.climb.time > 0) this.narrator.back(this.sim.legsLeft);
      if (this.sim.ascent === 0) this.arrive(0.9);
    }
  }

  // ── Every step, and every frame ─────────────────────────────────────────

  step(dir: Dir, up = false): void {
    this.between.remember(this.sim);
    if (this.title && dir !== 0) this.setOff();
    this.lastDir = dir;
    const { sim } = this;
    if (sim.act === "finale" && sim.weaver.mode === "hang") this.holding = dir === 0 ? 0 : this.holding + DT;
    sim.step(dir, up);
    for (const e of sim.drain()) this.react(e);
  }

  private react(e: SimEvent): void {
    const { sim } = this;
    this.scene.on(e, sim);
    this.sound.on(e, sim);
    this.hints.hear(e, sim);
    this.feel(e);
    this.input.latch?.on(e);
    // She first: who had been out before is only known until it is written down that they are out now.
    this.narrator.on(e, sim);
    this.progress.on(e, sim);
    if (e.type === "floor") this.arrive(1.2);
    else if (e.type === "climb" || e.type === "duel") this.hud.sign.depart();
    else if (e.type === "dead") this.killer = e.by;
  }
  private feel(e: SimEvent): void {
    // Whoever turned off the shaking screen would not thank us for a shaking hand.
    const rumble = this.save.data.options.shake ? rumbleFor(e) : null;
    if (rumble) this.input.rumble(...rumble);
  }

  /** Shows the moment `a` of the way from the last step to this one, `dt` seconds after the last shown. */
  present(dt: number, a: number, draw = true): void {
    if (!this.after.update(this.sim, dt)) return;
    this.between.at(a, this.sim, (simDt, lag) => {
      this.scene.lag = lag;
      this.scene.update(this.sim, dt, simDt);
      if (draw) this.scene.render(this.sim);
      if (!(this.title && this.menu.open)) this.write(dt);
    });
    this.hear(this.menu.open && !this.title);
  }
  /** Moves the picture on without the words, for scripts that take many steps at once. */
  settle(): void {
    this.between.at(1, this.sim, (simDt, lag) => {
      this.scene.lag = lag;
      this.scene.update(this.sim, simDt || DT, simDt);
    });
  }
  /** There is no picture any more, so there is nothing to hear either. What you had done is put down. */
  lose(): void {
    this.bankNow();
    this.sound.setMuted(true);
  }
  /** The picture stops, the music goes on behind a door. */
  playOn(): void {
    this.hear(true);
  }

  private hear(menu: boolean): void {
    this.sound.update(this.sim, this.title, menu, this.progress.climb.freed.length);
  }
  /** Everything there is to read. */
  private write(dt: number): void {
    const { sim, hud } = this;
    const { camera } = this.scene;
    hud.strands.hang(wallEdge(camera));
    const fade = 1 - Math.min(0.72, this.holding * 0.075);
    const word = hud.update(sim, dt, this.wanted(dt), besideYou(sim, camera), fade);
    this.narrator.meet(sim);
    if (!this.title && !this.menu.open) {
      this.narrator.dawdle(sim);
      this.narrator.alone(sim);
    }
    this.progress.meet(sim);
    this.narrator.update(dt, besideHer(sim, camera, word, hud.company, this.scene.weaver.stoops));
  }
  /** What your hands should be doing. */
  private wanted(dt: number): string {
    const { touch } = this.input;
    const { awaited } = this.pause;
    if (awaited !== 0) return holdAgain(awaited, touch, this.hints.taps);
    if (this.title && this.sim.act !== "sleep") return holdEither(touch, this.hints.taps);
    return this.hints.update(this.sim, dt, touch, this.narrator.hers.speaking);
  }

  /** What she says over you. */
  private condolence(): string {
    const { sim } = this;
    if (sim.legsLeft <= 1) return this.nextLast();
    const line = LOST_AT[whereOf(sim) ?? ""]?.[this.killer] ?? LOST_TO[this.killer];
    // Whatever it was comes first; then how near it was, or how often it has been; and then only something kind.
    const near = sim.phase === "climb" && sim.climbed > 0.85 ? LOST_NEARLY.climb : sim.phase === "duel" && nearlyOff(sim) ? LOST_NEARLY.duel : undefined;
    for (const one of [LOST_COUNT[this.progress.climb.falls], line, near]) {
      if (!one || this.fellTo.has(one)) continue;
      this.fellTo.add(one);
      return one;
    }
    // After hours she has kinder things to say, and says them less kindly.
    return this.progress.climb.ease === "late" && this.progress.climb.falls % 2 ? this.nextLateLost() : this.nextLost();
  }

  // ── When it is over ─────────────────────────────────────────────────────

  private endings(): AfterwardsHost {
    const { hud, input, progress } = this;
    const { card } = hud;
    return {
      lost: () => {
        const line = this.condolence();
        card.lost(line, { by: this.killer, where: whereOf(this.sim) }, input.touch);
        this.sound.speak(utter(line));
        this.untold.delete(this.killer);
      },
      untold: () => this.untold.has(this.killer),
      again: () => {
        this.restart(false, { duel: progress.climb.duel, awake: true });
        if (progress.another) this.narrator.tiedOn(progress.climb.freed, this.sim.legsLeft);
      },
      won: () => hud.quiet(),
      finish: () => {
        const { sim } = this;
        const note = progress.finish(sim);
        card.won((progress.climb.ease === "late" ? LATE_ENDINGS : ENDINGS)[sim.kept ? "kept" : progress.climb.freed.length >= SIBLINGS ? "all" : "let"], progress.climb, note, sim.kept);
      },
      ask: () => card.ask(input.touch ? "tap to go on" : "any key to go on"),
      credits: () => {
        if (this.menu.open) return;
        card.clear();
        this.giveMenuControls();
        this.menu.roll();
      }
    };
  }

  // ── The menu ────────────────────────────────────────────────────────────

  private openMenu(): void {
    if (this.menu.open || (this.after.begun && this.sim.act === "won")) return;
    if (!this.title) {
      this.pause.begin(this.lastDir);
      this.progress.bank(this.sim);
      if (this.sim.act !== "won") this.save.write();
    }
    this.giveMenuControls();
    this.menu.show();
  }
  private giveMenuControls(): void {
    this.input.clear();
    this.input.menu = true;
  }
  private closeMenu(back = false): void {
    this.menu.close(back);
    this.input.clear();
    this.input.menu = false;
    this.pause.end();
  }

  private menuHost(): MenuHost {
    const { progress, save, sound } = this;
    return {
      save,
      playing: () => !this.title,
      climb: () => progress.climb,
      ease: () => progress.climb.ease,
      resume: () => this.closeMenu(true),
      floor: (n) => {
        this.closeMenu();
        progress.goToFloor(n);
        this.narrator.forget();
        this.restart(false, { awake: true });
        progress.keep(this.sim);
        this.arrive(1.2);
      },
      fresh: (ease) => {
        this.closeMenu();
        progress.startOver(ease);
        this.narrator.forget();
        this.restart(true);
      },
      title: () => {
        progress.leave(this.sim);
        this.toTitle();
      },
      erase: () => {
        save.erase();
        this.toTitle();
      },
      gentle: (on) => {
        if (on === (progress.climb.ease === "gentle")) return;
        progress.setGentle(on);
        // At once: whoever asks for this needs it now, not at the next landing.
        this.sim.setDifficulty(progress.climb.ease);
      },
      changed: (k) => {
        this.applyOptions();
        if (k === "music" || k === "sound" || k === "voice") sound.sample(k);
        save.write();
      },
      tick: (on) => {
        sound.unlock();
        sound.tick(on);
      }
    };
  }

  /** Puts how you like things into effect. */
  private applyOptions(): void {
    const { options } = this.save.data;
    const { camera, lighting } = this.scene;
    camera.jolt = options.shake ? 1 : 0;
    camera.reduced = !options.shake;
    lighting.glare = options.flashes ? 1 : 0.2;
    this.hints.on = options.hints;
    this.hints.taps = options.latch;
    if (options.latch !== (this.input.latch !== null)) {
      this.input.clear();
      this.input.latch = options.latch ? new Latch(() => this.sim) : null;
    }
    this.sound.setLevels(options);
  }
  private toggleMuted(): void {
    const { sound, save } = this;
    sound.unlock();
    sound.setMuted(!sound.muted);
    this.hud.setMuted(sound.muted);
    save.data.options.muted = sound.muted;
    save.write();
  }

  // ── What comes from outside ─────────────────────────────────────────────

  private listen(): void {
    const { input, menu, sound } = this;
    input.onStep = (x, y) => menu.step(x, y);
    input.onConfirm = () => menu.confirm();
    input.onBack = () => menu.back();
    input.onPause = () => this.openMenu();
    input.onMute = () => this.toggleMuted();
    input.onPress = () => {
      sound.unlock();
      this.after.press(this.sim);
    };
    // On touch screens sound may only start as a finger lifts.
    addEventListener("pointerup", () => sound.unlock());
  }

  /** The game has been played in another window. At the title there is nothing here to lose, so it goes on from there. */
  private heardElsewhere(): void {
    const { save, sound } = this;
    this.applyOptions();
    sound.setMuted(save.data.options.muted);
    this.hud.setMuted(sound.muted);
    if (!this.title) return;
    save.follow();
    this.toTitle();
  }

  /** Stops for you when you look away, and keeps your place if you do not come back. */
  watchForLeaving(): void {
    this.save.listen(() => this.heardElsewhere());
    const stop = (): void => {
      if (!this.title && !this.after.begun) this.openMenu();
    };
    addEventListener("blur", stop);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stop();
        this.sound.suspend();
      } else this.sound.resume();
    });
    addEventListener("pagehide", () => this.bankNow());
  }
  private bankNow(): void {
    if (this.title || this.sim.act === "won") return;
    this.progress.bank(this.sim);
    this.save.write();
  }
}
