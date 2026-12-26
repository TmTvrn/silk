import { clamp01 } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { DOOR } from "../../hotel/paint/cellarage.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import { Cargo } from "./cargo.ts";
import { Route } from "./route.ts";
import { Walker } from "./walker.ts";

/** Where the heap is, where one stands to throw, and seconds the coal is in the air. */
const [HEAP, STANDS, FLIES] = [7.4, 2.5, 0.42];
const COAL: Rgb = [0.05, 0.05, 0.06];
const FLARE: Rgb = [1, 0.5, 0.2];

/** With a kitchen spoon, one lump at a time. They have been at it since the opening night, and it has never once gone out. */
export class Stoker implements Tenant {
  private readonly who: Walker;
  private readonly spoon = new Cargo("spoon");
  /** Where the fire is, over the ledge; and how big it is. */
  private readonly fire: number;
  private readonly size: number;
  /** Seconds since the last of it was thrown. */
  private since = 99;

  constructor(id: number, shelf: number, boiler: { r: number; y: number }) {
    const y = shelf + 0.45;
    this.fire = boiler.y + DOOR.up * boiler.r;
    this.size = boiler.r * DOOR.r;
    this.who = new Walker(id, new Route([[HEAP, y], [STANDS, y], [HEAP, y]]), { size: 0.74, pace: 2.5, again: 0.9, ground: shelf, hands: "out" }, 1);
  }

  update(w: Watch): void {
    const { spoon, who } = this;
    const was = who.along;
    who.update(w);
    spoon.update(who, w);
    this.since += w.dt;
    const there = HEAP - STANDS;
    if (was < there && who.along >= there) {
      this.since = 0;
      who.still = 0.8;
    }
  }

  draw(s: ShapeBatch, w: Watch): void {
    this.drawLight(s);
    this.who.draw(s, w);
    this.spoon.draw(s, w, this.who);
    this.drawOver(s);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    this.drawLight(s);
    this.who.drawUnder(s, w);
  }
  pose(crew: Crew, w: Watch): void {
    this.who.pose(crew, w, "spoon", this.spoon.late(this.who));
  }

  /** Black, on black brick: what can be seen of it is what it is in front of. */
  private drawLight(s: ShapeBatch): void {
    const { who } = this;
    if (who.out) s.glow(who.x, who.y + 0.35, 1.9, FLARE, 0.2);
  }

  /** Up, and in; and it says thank you. */
  drawOver(s: ShapeBatch): void {
    const { fire, since, size, who } = this;
    if (since > 2.4) return;
    const u = since / FLIES;
    if (u < 1) for (let i = 0; i < 3; i++) {
      const k = clamp01(u * 1.15 - i * 0.07);
      s.ball(STANDS - 0.5 + (0.3 - STANDS + 0.5) * k + i * 0.14, who.y + 0.6 + (fire - who.y - 0.6) * k + Math.sin(k * Math.PI) * 1.1, 0.13 - i * 0.02, COAL, 1.2, 0.8);
    }
    const lit = since - FLIES;
    if (lit < 0) return;
    const flare = Math.min(1, lit * 9) * Math.exp(-lit * 2.4);
    s.glow(0, fire, size * 2.7, FLARE, 0.5 * flare);
    for (let i = 0; i < 6; i++) {
      const up = lit * (1.3 + (i % 3) * 0.5);
      s.ball(Math.sin(i * 2.3) * size * 0.8 + Math.sin(lit * 5 + i) * 0.12, fire + up, 0.045, FLARE, 0, 0, 1.4, clamp01(1 - lit / (1 + (i % 3) * 0.3)));
    }
  }
}
