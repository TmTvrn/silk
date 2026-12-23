/** The lantern grubs: those that are hanging about, and those that have got out. */
import type { Sim } from "../../../sim/sim.ts";
import type { Lantern } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { drawLantern } from "./drawLantern.ts";
import { Escaped } from "./escaped.ts";
import { LanternMind } from "./lanternMind.ts";

export class LanternLife {
  private readonly escaped = new Escaped();
  private readonly now: Senses;
  private readonly minds: Memories<Lantern, LanternMind>;
  /** Whether the last one to go was burst by you. */
  private fed = false;

  constructor(now: Senses) {
    this.now = now;
    this.minds = new Memories((b) => new LanternMind(b), (m) => {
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

  /** `lag` is how far the shaft is from where the game has it; what you are holding goes with you instead. */
  draw(s: ShapeBatch, { lanterns, larva }: Sim, view: View, lag: number): void {
    for (const b of lanterns) {
      if (!view.shows(b.y, 4)) continue;
      const held = larva.lanternId === b.id;
      s.offsetY = held ? 0 : lag;
      drawLantern(s, this.minds.of(b), b.x, b.y, b.armour, held ? larva.tension : 0, b.roosting ? view.high + 1 - b.y : 0);
    }
    s.offsetY = 0;
  }
  drawEscaped(s: ShapeBatch): void {
    this.escaped.draw(s);
  }
}
