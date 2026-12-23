/**
 * What shows you where you are: her thread, come out of its hole and down to the
 * line you are on. It has weight, so it swings wide, goes a hair too far, and settles.
 */
import { clamp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { path, svg } from "../marks/svg.ts";
import { calm } from "../motion.ts";
import { Spring } from "../spring.ts";

/** A line to lie under, in the plate's own pixels. */
export interface Rest {
  x0: number;
  x1: number;
  y: number;
}

export class Silk {
  readonly el = svg("svg", { class: "silk", "aria-hidden": "true", focusable: "false" });
  private readonly shadow = path("", { class: "shadow" });
  private readonly thread = path("", { class: "thread" });
  private readonly twist = path("", { class: "twist" });
  private readonly glow = path("", { class: "glow" });
  private readonly lit = path("", { class: "lit" });
  private hole: Point = { x: 0, y: 0 };
  /** How far down it is, where it meets the line and where it ends. */
  private readonly y = new Spring(430, 27);
  private readonly near = new Spring(520, 38);
  private readonly far = new Spring(330, 25);
  /** How far out it swings on the way down, and how much it gives in the middle. */
  private readonly bow = new Spring(210, 11);
  private readonly sag = new Spring(1500, 15);
  private frame = 0;
  private last = 0;

  constructor() {
    this.el.append(this.shadow, this.glow, this.thread, this.twist, this.lit);
  }

  hang(hole: Point, w: number, h: number): void {
    this.hole = hole;
    this.el.setAttribute("viewBox", `0 0 ${w} ${h}`);
  }

  /** Goes to a line; `at once` is for when the line itself has moved. */
  to({ x0, x1, y }: Rest, atOnce: boolean): void {
    const [near, far] = x0 > this.hole.x ? [x0, x1] : [x1, x0];
    this.near.want = near;
    this.far.want = far;
    this.y.want = y;
    if (atOnce || calm()) {
      for (const s of [this.near, this.far, this.y, this.bow, this.sag]) s.rest();
      this.draw();
    } else this.start();
  }
  /** Lets it all the way in, to be let out again. */
  wind(): void {
    this.y.set(this.hole.y + 8);
    this.near.set(this.hole.x + 4);
    this.far.set(this.hole.x + 10);
  }
  pluck(k: number): void {
    if (calm()) return;
    this.sag.v += k;
    this.start();
  }

  private start(): void {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.step);
  }
  private readonly step = (now: number): void => {
    const dt = clamp((now - this.last) / 1000, 0.001, 0.04);
    this.last = now;
    this.bow.want = clamp(this.y.v * -0.016, -16, 16);
    let busy = false;
    for (const s of [this.near, this.far, this.y, this.bow, this.sag]) busy = s.step(dt) || busy;
    this.draw();
    this.frame = busy ? requestAnimationFrame(this.step) : 0;
  };

  private draw(): void {
    const { x, y: top } = this.hole;
    const [y, near, far, bow] = [this.y.x + 2, this.near.x, this.far.x, this.bow.x];
    const d = far < near ? -1 : 1;
    const turn = Math.min(18, Math.max(2, (y - top) * 0.5));
    const down = `M${x} ${top}C${x + bow} ${top + (y - top) * 0.35} ${x + bow * 1.3} ${y - (y - top) * 0.35} ${x + d} ${y - turn}`;
    const mid = (near + far) / 2;
    const under = `Q${mid} ${y + 2.4 + this.sag.x} ${far} ${y}q${7 * d} -1.6 ${7.4 * d} -5.4q${-0.6 * d} -3.4 ${-3.4 * d} -1.6`;
    const whole = `${down}C${x + d * 2} ${y - 2} ${x + d * 9} ${y + 1.5} ${near} ${y}${under}`;
    for (const n of [this.shadow, this.thread, this.twist]) n.setAttribute("d", whole);
    for (const n of [this.glow, this.lit]) n.setAttribute("d", `M${near} ${y}${under}`);
  }
}
