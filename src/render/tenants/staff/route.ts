import { distance } from "../../../shared/math.ts";
import type { Point } from "../../../shared/point.ts";

/** A way along the wall, as a string of places. */
export class Route {
  readonly length: number;
  private readonly places: readonly (readonly [number, number])[];
  private readonly marks: number[] = [0];

  constructor(places: readonly (readonly [number, number])[]) {
    this.places = places;
    let length = 0;
    for (let i = 1; i < places.length; i++) {
      const [ax, ay] = places[i - 1] as readonly [number, number];
      const [bx, by] = places[i] as readonly [number, number];
      length += distance(bx - ax, by - ay);
      this.marks.push(length);
    }
    this.length = length;
  }

  /** Puts `out` this far along it, and says which way it goes there: 0 up, turning left. */
  at(along: number, out: Point): number {
    let i = 1;
    while (i < this.places.length - 1 && along > (this.marks[i] as number)) i++;
    const [ax, ay] = this.places[i - 1] as readonly [number, number];
    const [bx, by] = this.places[i] as readonly [number, number];
    const from = this.marks[i - 1] as number;
    const k = Math.min(1, Math.max(0, (along - from) / ((this.marks[i] as number) - from || 1)));
    out.x = ax + (bx - ax) * k;
    out.y = ay + (by - ay) * k;
    return Math.atan2(ax - bx, by - ay);
  }
}
