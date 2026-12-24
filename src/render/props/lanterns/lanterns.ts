/** The lantern grubs: those that are hanging about, and those that have got out. */
import type { Sim } from "../../../sim/sim.ts";
import type { Lantern } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { drawLantern, drawOverLantern, drawUnderLantern } from "./drawLantern.ts";
import type { Loose } from "./escaped.ts";
import { Escaped } from "./escaped.ts";
import { LanternMind } from "./lanternMind.ts";

/** Told how to hold one that is modelled: `load` is how tight your line is, if you are on it. `held` ones go with you, and not with the shaft. */
export type Hold = (b: Lantern, m: LanternMind, load: number, held: boolean) => void;

export class LanternLife {
  /** There are puppets for those who come from now on. */
  modelled = false;
  /** Told how far the shaft is from where the game has it, just before the picture is taken. */
  follow: (lag: number) => void = () => undefined;
  /** Puts the light on the points of those that are armoured and modelled. */
  shine: (s: ShapeBatch) => void = () => undefined;
  private readonly escaped = new Escaped();
  private readonly now: Senses;
  private readonly minds: Memories<Lantern, LanternMind>;
  /** Whether the last one to go was burst by you. */
  private fed = false;

  constructor(now: Senses) {
    this.now = now;
    this.minds = new Memories((b) => {
      const m = new LanternMind(b);
      m.modelled = this.modelled;
      return m;
    }, (m) => {
      if (m.y > -24) this.escaped.add(m, this.fed);
      this.fed = false;
    });
  }
  clear(): void {
    this.minds.clear();
    this.escaped.clear();
  }
  burst(fed: boolean): void {
    this.fed = this.fed || fed;
  }

  update({ lanterns, larva, scrollV }: Sim): void {
    this.minds.update(lanterns, (b, m) => {
      const held = larva.lanternId === b.id;
      m.update(b, this.now, held, held ? larva.tension : 0);
    });
    this.escaped.update(this.now.dt, scrollV);
  }

  /** Everybody who shows and is modelled. Those who were here before their puppets were change over out of sight. */
  pose({ lanterns, larva }: Sim, view: View, to: Hold): void {
    for (const b of lanterns) {
      const m = this.minds.of(b);
      const held = larva.lanternId === b.id;
      if (!view.shows(b.y, 4)) m.modelled = this.modelled;
      else if (m.modelled) to(b, m, held ? larva.tension : 0, held);
    }
  }
  /** Those that have got out of theirs. */
  get loose(): readonly Loose[] {
    return this.escaped.items;
  }
  unmodel(): void {
    this.modelled = false;
    this.follow = this.shine = () => undefined;
    this.minds.clear();
    this.escaped.clear();
  }

  /** `lag` is how far the shaft is from where the game has it; what you are holding goes with you instead. */
  draw(s: ShapeBatch, { lanterns, larva }: Sim, view: View, lag: number): void {
    this.follow(lag);
    for (const b of lanterns) {
      if (!view.shows(b.y, 4)) continue;
      const m = this.minds.of(b);
      const held = larva.lanternId === b.id;
      const hook = b.roosting ? view.high + 1 - b.y : 0;
      s.offsetY = held ? 0 : lag;
      if (m.modelled) drawUnderLantern(s, m, b.x, b.y, b.armour, hook);
      else drawLantern(s, m, b.x, b.y, b.armour, held ? larva.tension : 0, hook);
    }
    s.offsetY = 0;
  }
  /** The light of those that are modelled, over the picture. */
  drawOver(s: ShapeBatch, { lanterns, larva }: Sim, view: View, lag: number): void {
    for (const b of lanterns) {
      const m = this.minds.of(b);
      if (!m.modelled || !view.shows(b.y, 4)) continue;
      const held = larva.lanternId === b.id;
      s.offsetY = held ? 0 : lag;
      drawOverLantern(s, m, b.x, b.y, b.armour, held ? larva.tension : 0);
    }
    s.offsetY = 0;
    this.shine(s);
  }
  drawEscaped(s: ShapeBatch): void {
    this.escaped.draw(s);
  }
}
