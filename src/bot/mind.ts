import { Rng } from "../sim/rng.ts";
import type { Dir } from "../sim/types.ts";
import type { BotSkill } from "./skills.ts";

/** What the bot carries from one step to the next, whatever it is in the middle of. */
export class BotMind {
  readonly skill: BotSkill;
  readonly rng: Rng;
  /** The way it means to go. */
  want: Dir = 1;
  /** It is rolling itself up its line. */
  up = false;
  /** What it has laid eyes on, by id, and whether it took it in. */
  private readonly noticed = new Map<number, boolean>();

  constructor(skill: BotSkill, seed: number) {
    this.skill = skill;
    this.rng = new Rng(seed ^ 0x9e3779b9);
  }

  /** Makes up its mind, and goes. */
  go(way: number): Dir {
    return (this.want = way as Dir);
  }
  /** Whether it has seen something for what it is. It looks once; `careless` is the chance it does not. */
  sees(id: number, careless: number): boolean {
    let seen = this.noticed.get(id);
    if (seen === undefined) this.noticed.set(id, (seen = this.rng.next() >= this.skill.slip * careless));
    return seen;
  }
}

/** Nothing is this far off. */
export const FAR = 99;
