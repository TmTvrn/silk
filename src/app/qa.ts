/** Loaded only with ?qa: lets scripts step the real game, or watch a bot play it live. */
import { BOT_SKILLS, Bot } from "../bot/bot.ts";
import type { Sim } from "../sim/sim.ts";
import type { Dir } from "../sim/types.ts";

export interface Rig {
  sim: () => Sim;
  step: (dir: Dir) => void;
  settle: () => void;
  present: (dt: number, draw: boolean) => void;
  restart: (title: boolean) => void;
  /** Chooses the floor the next restart begins on. */
  at: (floor: number) => void;
  /** Gives the bot the controls of the running game, if it is running. */
  /** The landing says its name and she says her piece. */
  greet: () => void;
  fly: (pilot: (s: Sim) => Dir) => void;
}

export function attach(rig: Rig): void {
  let bot = new Bot(BOT_SKILLS.expert, 1);
  const api = {
    get sim(): Sim {
      return rig.sim();
    },
    /** Holds one direction for a number of 120 Hz steps. */
    run(steps: number, dir: Dir): void {
      for (let i = 0; i < steps; i++) {
        rig.step(dir);
        if (i % 2 === 1 || i === steps - 1) rig.settle();
      }
    },
    /** Lets the bot play until the condition holds. Returns false if it never did. */
    play(until: (s: Sim) => boolean, max = 60000): boolean {
      for (let i = 0; i < max; i++) {
        if (until(rig.sim())) return true;
        rig.step(bot.decide(rig.sim()));
        if (i % 2 === 1) rig.settle();
      }
      return false;
    },
    restart(title: boolean): void {
      rig.restart(title);
      bot = new Bot(BOT_SKILLS.expert, 1);
    },
    /** Starts again on a floor, at its landing, its climb or its duel. */
    go(floor: number, phase: "rest" | "climb" | "duel" = "rest"): void {
      rig.at(floor);
      rig.restart(false);
      bot = new Bot(BOT_SKILLS.expert, 1);
      if (phase === "rest") rig.greet();
      else rig.sim().begin(phase);
    },
    /** Lets time pass on screen (cards, mood, the moth) without drawing it. */
    wait(seconds: number): void {
      for (let t = 0; t < seconds; t += 1 / 60) rig.present(1 / 60, false);
    },
    /** Both together, as they are when somebody is playing; left out, the bot plays. */
    live(seconds: number, dir?: Dir): void {
      for (let t = 0; t < seconds; t += 1 / 30) {
        for (let i = 0; i < 4; i++) rig.step(dir ?? bot.decide(rig.sim()));
        rig.present(1 / 30, false);
      }
    },
    draw(): void {
      rig.present(0, true);
    }
  };
  Object.assign(window, { silk: api });
  rig.fly((s) => bot.decide(s));
  rig.present(1 / 60, true);
}
