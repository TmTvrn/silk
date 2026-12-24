import { vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import type { Bed, Kind } from "./wrapped.ts";
import { drawWrapped, shadeWrapped } from "./wrapped.ts";

const bed = (size: number): Bed => ({ x: 0, y: 0, size, angle: 0, effort: 0, clock: 0, pushAt: 0, pushSide: 1, push: 0, full: 1 });

/** Two who were dancing when she came for them. She did not like to part them. They still go round. */
export class Couple implements Tenant {
  private readonly id: number;
  private readonly x: number;
  private readonly y: number;
  private readonly kinds: readonly [Kind, Kind];
  private readonly beds: readonly [Bed, Bed];
  private turn: number;

  constructor(id: number, x: number, y: number, kinds: readonly [Kind, Kind], size = 1.2) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.kinds = kinds;
    this.beds = [bed(size), bed(size * 0.92)];
    this.turn = vary(id, 1) * 6;
  }

  update(w: Watch): void {
    // In three: one slow, two quick.
    const beat = (w.time * 0.55 + vary(this.id, 2)) % 1;
    this.turn += w.dt * (0.25 + 0.5 * Math.exp(-beat * 5)) * (0.4 + 0.6 * w.calm);
    const sway = Math.sin(w.time * 0.6 + this.id) * 0.05 * w.calm;
    this.beds.forEach((b, i) => {
      const a = this.turn + i * Math.PI;
      b.clock += w.dt;
      b.x = this.x + Math.cos(a) * 0.62 + sway * 2;
      b.y = this.y - i * 0.08;
      b.angle = sway - Math.cos(a) * 0.09;
    });
  }

  draw(s: ShapeBatch, w: Watch): void {
    const [a, b] = this.beds;
    this.drawRopes(s, w);
    // Whoever is further away, first.
    const { kinds } = this;
    if (Math.sin(this.turn) <= 0) drawWrapped(s, w, kinds[1], b);
    drawWrapped(s, w, kinds[0], a);
    if (Math.sin(this.turn) > 0) drawWrapped(s, w, kinds[1], b);
    this.drawOver(s, w);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    this.drawRopes(s, w);
    for (const one of this.beds) shadeWrapped(s, w, one);
  }
  /** Face to face, all the way round. */
  pose(crew: Crew, w: Watch): void {
    const { beds, kinds, turn } = this;
    const one = (i: 0 | 1): void => crew.guest(kinds[i], beds[i], w, beds[i].size, Math.atan2(-Math.cos(turn), Math.sin(turn)) + i * Math.PI);
    const near = Math.sin(turn) > 0 ? 1 : 0;
    one(near ? 0 : 1);
    one(near);
  }
  private drawRopes(s: ShapeBatch, w: Watch): void {
    const top = this.y + 1.1;
    s.line(this.x, top, this.x, top + 3 + vary(this.id, 4) * 2, 0.036, 0.028, w.silk, 0.85);
    for (const one of this.beds) s.line(one.x, one.y, this.x, top, 0.026, 0.026, w.silk, 0.8);
  }
  /** What she tied them together with. */
  drawOver(s: ShapeBatch, w: Watch): void {
    const [a, b] = this.beds;
    const y = this.y - 0.95;
    for (let i = 0; i < 3; i++) s.line(Math.min(a.x, b.x) - 0.46, y - i * 0.3, Math.max(a.x, b.x) + 0.46, y - 0.12 - i * 0.3, 0.026, 0.026, w.silk, 0.7);
  }
}
