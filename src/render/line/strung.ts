/**
 * Over her, there is nobody at the other end of your line: you have made it fast
 * to both walls, and it goes through her rope on the way. It is drawn from you to
 * the wall you mean to go to; and behind you, back to the one you came from.
 */
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { PALE } from "../palette.ts";
import { CUT_Y } from "../weaver/cutRope.ts";

export class Strung {
  /** The wall you are going to, and where on it your line is tied. */
  private side = 0;
  readonly hand: Point = { x: 0, y: CUT_Y };

  /** Returns true when it is another length of line that you have hold of. */
  update({ larva: l, phase }: Sim): boolean {
    const was = this.side;
    if (phase !== "cut") this.side = 0;
    else if (l.state === "cling") this.side = -l.side;
    else if (this.side === 0) this.side = -(Math.sign(l.x) || 1);
    this.hand.x = this.side * ARENA.HALF_WIDTH;
    return was !== this.side;
  }
  get on(): boolean {
    return this.side !== 0;
  }

  /** The rest of it, behind you. */
  draw(s: ShapeBatch, { larva: l }: Sim, t: number): void {
    const { hand, side } = this;
    for (const o of [-1, 1]) {
      // Three turns round a nail, either side.
      for (let i = -1; i <= 1; i++) s.cord(o * (ARENA.HALF_WIDTH - 0.35), CUT_Y, o * ARENA.HALF_WIDTH, CUT_Y + i * 0.26, 0.04, 0.022, PALE, 1, 0.1, 0, 8);
    }
    if (l.state === "cling") return;
    const from = -side * ARENA.HALF_WIDTH;
    const sag = l.state === "zip" ? 0.1 : 0.7;
    let [px, py] = [from, hand.y];
    for (let i = 1; i <= 12; i++) {
      const u = i / 12;
      const x = from + (l.x - from) * u;
      const y = hand.y + (l.y - hand.y) * u - Math.sin(u * Math.PI) * (sag + 0.08 * Math.sin(t * 23 + u * 9));
      s.cord(px, py, x, y, 0.06, 0.06, PALE, 1, 0.1, i, 4.6);
      [px, py] = [x, y];
    }
  }
}
