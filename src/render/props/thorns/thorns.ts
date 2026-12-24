import { vary } from "../../../shared/math.ts";
import { ARENA } from "../../../sim/tuning.ts";
import type { Thorn } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE } from "../../palette.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { Crawler } from "./crawler.ts";
import type { Going } from "./drawThorn.ts";
import { drawThorn } from "./drawThorn.ts";

/** What is on the walls. */
export class ThornLife {
  /** There are puppets for those who come from now on. */
  modelled = false;
  /** Told how far the shaft is from where the game has it, just before the picture is taken. */
  follow: (lag: number) => void = () => undefined;
  /** Puts the light on those that are modelled, once they are in the picture. */
  shine: (s: ShapeBatch) => void = () => undefined;
  /** The same for those that have lost the wall, which are in front of her. */
  shineFalling: (s: ShapeBatch) => void = () => undefined;
  private readonly minds = new Memories((n: Thorn) => {
    const m = new Crawler(n);
    m.modelled = this.modelled;
    return m;
  });
  private readonly now: Senses;

  constructor(now: Senses) {
    this.now = now;
  }
  clear(): void {
    this.minds.clear();
  }

  update(thorns: readonly Thorn[], scrollSpeed: number): void {
    const fall = scrollSpeed * this.now.dt;
    this.minds.update(thorns, (n, m) => {
      m.update(n, this.now, fall);
    });
  }

  /** Puts everybody who shows and is modelled in place. Those who were here before their puppets were change over out of sight. */
  pose(thorns: readonly Thorn[], view: View, to: (n: Thorn, y: number, g: Going) => void): void {
    for (const n of thorns) {
      const m = this.minds.of(n);
      if (!view.shows(n.y, 2.5)) m.modelled = this.modelled;
      else if (m.modelled) to(n, n.y + m.recoil.at * 0.4, this.going(n, m));
    }
  }
  unmodel(): void {
    this.modelled = false;
    this.minds.clear();
    this.follow = this.shine = this.shineFalling = () => undefined;
  }

  draw(s: ShapeBatch, thorns: readonly Thorn[], view: View): void {
    this.follow(s.offsetY);
    for (const n of thorns) {
      if (!view.shows(n.y, 2)) continue;
      const m = this.minds.of(n);
      if (m.modelled) {
        s.shade(n.side * (ARENA.HALF_WIDTH - 0.6), n.y, 1.9, 0.5);
        continue;
      }
      drawThorn(s, n.side * ARENA.HALF_WIDTH, n.y + m.recoil.at * 0.4, (n.side * Math.PI) / 2, n.side, this.going(n, m));
      if (m.sneezed < 0.5) drawTchoo(s, n, m.sneezed);
    }
  }
  drawOver(s: ShapeBatch, thorns: readonly Thorn[], view: View): void {
    // What shines is where the picture has it already.
    const { offsetY } = s;
    s.offsetY = 0;
    this.shine(s);
    s.offsetY = offsetY;
    for (const n of thorns) {
      const m = this.minds.of(n);
      if (m.modelled && m.sneezed < 0.5 && view.shows(n.y, 2)) drawTchoo(s, n, m.sneezed);
    }
  }

  private going(n: Thorn, m: Crawler): Going {
    return { id: n.id, floor: this.now.floor, clock: m.clock, gait: m.gait, going: m.going, raise: m.hackles.at, alert: m.alert, sniff: m.sniff, curl: 0 };
  }
}

/** What came out: down the wall, and off to one side. */
function drawTchoo(s: ShapeBatch, n: Thorn, t: number): void {
  const x = n.side * (ARENA.HALF_WIDTH - 0.34);
  const y = n.y - 1.35;
  for (let i = 0; i < 5; i++) {
    const a = -1.5708 - n.side * (i - 1.2) * 0.3;
    const d = (0.3 + vary(n.id, 60 + i) * 0.5) * (1 - Math.exp(-t * 11)) * 1.9;
    const l = 0.16 * (1 - t * 2);
    s.line(x + Math.cos(a) * d, y + Math.sin(a) * d, x + Math.cos(a) * (d + l), y + Math.sin(a) * (d + l), 0.03, 0.012, BONE, 0.85 * (1 - t * 2));
  }
}
