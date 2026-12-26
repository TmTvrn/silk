import { clamp01, damp, distance, vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Watch } from "../watch.ts";
import type { Crawl } from "./crawler.ts";
import { drawCrawler, shadeCrawler } from "./crawler.ts";
import type { Modelled } from "./cargo.ts";
import type { Route } from "./route.ts";

/** How close you come before they stop what they are doing and look. */
const NOTICES = 4.6;
/** How much of a route is spent going into, or coming out of, a hole at the end of it. */
const HOLE = 0.9;

export interface Habits {
  size: number;
  /** Its own lengths a second. */
  pace: number;
  /** Whether each end of the route is a hole it goes in and out of. */
  from?: boolean;
  into?: boolean;
  /** Goes on with what it is doing, whoever is looking. */
  bold?: boolean;
  /** Seconds before it sets out. */
  after?: number;
  /** Seconds before it does it all again; left out, once is enough. */
  again?: number;
  /** The height of the ledge, for those who go along one on their feet; and what they do with their hands. */
  ground?: number;
  hands?: "up" | "out";
}

/** One of the staff on its way somewhere: a few quick steps, a stop to feel the wall, a few more. */
export class Walker implements Crawl {
  x = 0;
  y = 0;
  heading = 0;
  size: number;
  walked = 0;
  tuck = 0;
  paws = 0;
  beat = 0;
  /** How much of it has come out of the dark. */
  seen = 1;
  /** How far along it is, below zero while it has not set out. */
  along: number;
  /** Seconds it will go on standing still. */
  still = 0;
  readonly route: Route;
  readonly ground: number | undefined;
  readonly hands: "up" | "out" | undefined;
  private readonly id: number;
  private readonly habits: Habits;
  private speed = 0;
  private wait: number;
  /** Counts its stops, so that no two are alike. */
  private stops = 0;
  private until: number;

  constructor(id: number, route: Route, habits: Habits, start = 0) {
    this.id = id;
    this.route = route;
    this.habits = habits;
    this.size = habits.size;
    this.ground = habits.ground;
    this.hands = habits.hands;
    this.along = start;
    this.wait = habits.after ?? 0;
    this.until = start + 1 + vary(id, 1) * 3;
    this.heading = route.at(Math.max(0, start), this);
  }

  /** Whether there is anything of it to be seen. */
  get out(): boolean {
    return this.wait <= 0 && this.along < this.route.length;
  }

  update(w: Watch): void {
    const { habits: h, id, route } = this;
    if (this.wait > 0) {
      this.wait -= w.dt;
      return;
    }
    if (this.along >= route.length) {
      if (h.again === undefined) return;
      this.along = 0;
      this.until = 1 + vary(id, this.stops) * 3;
      this.wait = h.again * (0.7 + vary(id, this.stops + 9) * 0.6);
      return;
    }
    // They stop when the wall shakes, and when you come by.
    if (w.jolt > 0.25) this.still = Math.max(this.still, 0.3 + vary(id, 2) * 0.7);
    const near = !h.bold && distance(w.youX - this.x, w.youY - this.y) < NOTICES;
    if (near) this.still = Math.max(this.still, 0.25);
    if (this.along > this.until && !h.bold) {
      this.stops++;
      this.still = Math.max(this.still, 0.25 + vary(id, this.stops * 3) * 1.1);
      this.until = this.along + 0.8 + vary(id, this.stops * 5) * 3.4;
    }
    this.still -= w.dt;
    const go = this.still > 0 ? 0 : h.pace * this.size * (0.85 + 0.3 * vary(id, this.stops));
    this.speed += (go - this.speed) * damp(go > 0 ? 9 : 22, w.dt);
    const step = this.speed * w.dt;
    this.along += step;
    this.walked += step / this.size;
    this.tuck += ((near ? 0.28 : 0) - this.tuck) * damp(12, w.dt);
    this.paws += ((this.still > 0 && !near ? 0.7 : 0) - this.paws) * damp(9, w.dt);
    this.beat += w.dt * (6 + 3 * vary(id, 4));

    const wanted = route.at(this.along, this);
    const turn = Math.atan2(Math.sin(wanted - this.heading), Math.cos(wanted - this.heading));
    this.heading += turn * damp(10, w.dt);
    const inside = Math.min(h.from ? this.along / HOLE : 1, h.into ? (route.length - this.along) / HOLE : 1);
    this.size = h.size * (0.35 + 0.65 * clamp01(inside));
    this.seen = clamp01(inside * 1.6);
  }

  draw(s: ShapeBatch, w: Watch): void {
    if (this.out) drawCrawler(s, w, this, w.ink, this.seen);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    if (this.out) shadeCrawler(s, w, this);
  }
  /** With something in its arms, perhaps, which leans so far the other way. */
  pose(crew: Crew, w: Watch, load?: Modelled, late?: number): void {
    if (this.out) crew.servant(this, w, load, late);
  }
}
