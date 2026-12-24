import { damp, vary } from "../../../shared/math.ts";
import { Spring } from "../../../shared/spring.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Frame } from "../../props/frame.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";

const at = new Frame();

/** A bed with nobody in it. It has been darned all the same. */
export class Husk implements Tenant {
  private readonly id: number;
  private readonly x: number;
  private readonly y: number;
  private readonly size: number;
  private readonly swing = new Spring();
  /** Where whatever hangs loose from it has got to. */
  private late = 0;

  constructor(id: number, x: number, y: number, size = 1.05 + vary(id, 1) * 0.4) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.size = size;
  }

  update(w: Watch): void {
    // Nothing in it to stop it swinging.
    const draught = Math.sin(w.time * 0.9 + this.id) * 0.09 + Math.sin(w.time * 0.37 + this.id * 2) * 0.06;
    this.swing.to(draught * w.calm + w.jolt * 0.5, w.dt, 3.74, 0.151);
    this.late += (this.swing.at - this.late) * damp(3, w.dt);
  }

  draw(s: ShapeBatch, w: Watch): void {
    const { id, size: k, x, y } = this;
    this.drawUnder(s, w);
    at.set(x, y, this.swing.at, k);
    const wrap = (u0: number, v0: number, u1: number, v1: number, r0: number, r1: number, c: Rgb): void =>
      s.wound(at.X(u0, v0), at.Y(u0, v0), at.X(u1, v1), at.Y(u1, v1), r0 * k, r1 * k, c, 0.5, id, 0, 3.4);
    // The far side of it; the dark where they were; and the near side, split from top to bottom and curling.
    const gape = 0.1 + Math.abs(this.swing.at) * 0.3;
    wrap(0, -0.02, 0, -0.5, 0.12, 0.33, w.silk);
    wrap(0, -0.5, 0, -1.2, 0.36, 0.33, w.dusk);
    wrap(0, -1.2, 0, -1.7, 0.33, 0.14, w.dusk);
    at.limb(s, 0, -0.62, 0.02, -1.42, 0.13 + gape * 0.5, 0.15 + gape * 0.6, w.ink, 0, 0);
    for (const o of [-1, 1]) {
      wrap(o * 0.2, -0.42, o * (0.27 + gape), -1.02, 0.19, 0.17, w.silk);
      wrap(o * (0.27 + gape), -1.02, o * (0.22 + gape * 1.5), -1.62, 0.17, 0.07, w.silk);
      at.line(s, o * 0.28, -1.5, o * (0.36 + gape * 2), -2.1 - vary(id, 5 + o) * 0.6, 0.022 * k, 0.01 * k, w.silk, 0.7);
    }
    // One stitch, at the top.
    at.line(s, -0.2, -0.56, 0.22, -0.5, 0.024 * k, 0.024 * k, w.silk, 0.85);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    const { id, size: k, x, y } = this;
    s.line(x, y, x, y + 2 + vary(id, 3) * 2, 0.03, 0.024, w.silk, 0.8);
    s.shade(x, y - k, 0.95 * k, 0.4);
  }
  pose(crew: Crew, w: Watch): void {
    crew.husk(this.x, this.y, this.size, this.swing.at, this.late, w);
  }
}
