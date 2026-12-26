/** Loaded only with ?qa: lets scripts step the real game, or watch a bot play it live. */
import { Bot } from "../bot/bot.ts";
import { BOT_SKILLS } from "../bot/skills.ts";
import type { Climb } from "../save/save.ts";
import { newClimb } from "../save/save.ts";
import type { Point } from "../shared/point.ts";
import type { Sim } from "../sim/sim.ts";
import type { Difficulty, Dir, Phase } from "../sim/types.ts";
import type { Game } from "./game.ts";

const newBot = (): Bot => new Bot(BOT_SKILLS.expert, 1);

/** Puts `window.silk` there for scripts. */
export function attach(game: Game): () => void {
  let bot = newBot();
  /** Which way first: `up` is what it made up its mind to as it decided. */
  const botStep = (): void => {
    const dir = bot.decide(game.sim);
    game.step(dir, bot.up);
  };
  const restart = (title: boolean, climb: Climb): void => {
    game.progress.climb = climb;
    game.narrator.forget();
    game.restart(title);
    bot = newBot();
  };
  const api = {
    /** The Weaver has been put together, which she waits for the clock to move to do. */
    dressed: game.scene.dressed,
    get sim(): Sim {
      return game.sim;
    },
    /** Holds one direction for a number of 120 Hz steps. */
    run(steps: number, dir: Dir, up = false): void {
      for (let i = 0; i < steps; i++) {
        game.step(dir, up);
        if (i % 2 === 1 || i === steps - 1) game.settle();
      }
    },
    /** Lets the bot play until the condition holds. Returns false if it never did. */
    play(until: (s: Sim) => boolean, max = 60000): boolean {
      for (let i = 0; i < max; i++) {
        if (until(game.sim)) return true;
        botStep();
        if (i % 2 === 1) game.settle();
      }
      return false;
    },
    restart(title: boolean): void {
      const { climb } = game.progress;
      restart(title, game.sim.act === "won" ? newClimb(climb.ease) : { ...climb, duel: false, ascent: 0 });
    },
    /** How the climbs that `go` begins are to be climbed. */
    setEase(ease: Difficulty): void {
      game.progress.climb.ease = ease;
    },
    /** Starts again on a floor, at its landing, its climb or its duel. */
    go(floor: number, phase: Phase = "rest", ascent = 0): void {
      restart(false, { ...newClimb(game.progress.climb.ease, floor), ascent });
      if (phase === "rest") game.arrive(0.2);
      else game.sim.begin(phase === "duel" ? "duel" : "climb");
    },
    /** Lets time pass on screen (cards, mood, the moth) without drawing it. */
    wait(seconds: number): void {
      for (let t = 0; t < seconds; t += 1 / 60) game.present(1 / 60, 1, false);
    },
    /** Both together, as they are when somebody is playing; left out, the bot plays. */
    live(seconds: number, dir?: Dir, up = false): void {
      for (let t = 0; t < seconds; t += 1 / 30) {
        for (let i = 0; i < 4; i++) {
          if (dir === undefined) botStep();
          else game.step(dir, up);
        }
        game.present(1 / 30, 1, false);
      }
    },
    draw(): void {
      game.present(0, 1);
    },
    /** Where something in the world is in the window, in fractions of it, for a script that wants a closer look. */
    where(x: number, y: number): Point {
      return game.scene.camera.project(x, y);
    }
  };
  Object.assign(window, { silk: api });
  game.present(1 / 60, 1);
  return botStep;
}
