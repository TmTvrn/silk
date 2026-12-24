import { damp, distance, vary } from "../../../shared/math.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import { Clutch } from "./clutch.ts";
import type { Crawl } from "./crawler.ts";
import { drawCrawler, shadeCrawler } from "./crawler.ts";
import { Hatchling } from "./hatchling.ts";

/** Where the little ones have been put down, from the middle of the eggs. The last found a place for itself, on top. */
const COTS = [[-1.72, 0], [-1.18, 0], [1.24, 0], [1.82, 0], [0.02, 1.26]] as const;
/** Seconds one of them has its look at you before anybody minds. */
const LOOKS = 2.6;
/** Seconds of patting it takes. */
const PATS = 1.5;
const PACE = 1.5;

/** The eggs that are nearly ready, on the floor where it is warm; those who were early, asleep round them; and one of the staff to see that they stay asleep. */
export class Creche implements Tenant {
  private readonly id: number;
  private readonly x: number;
  private readonly y: number;
  private readonly eggs: Clutch;
  private readonly cots: readonly Hatchling[];
  private readonly minder: Crawl & { hands?: "up" | "out" | undefined };
  /** Whose turn it is to wake, how long until it does or since it did, and how much more patting it needs. */
  private turn: number;
  private wait: number;
  private woken = 0;
  private patting = 0;

  constructor(id: number, x: number, shelf: number) {
    this.id = id;
    this.x = x;
    this.y = shelf;
    this.eggs = new Clutch(id + 500, { x, y: shelf + 0.62, r: 0.78 }, true);
    this.cots = COTS.map(([dx, dy], i) => new Hatchling(id * 9 + i, x + dx, shelf + 0.1 + dy, 0.25 + vary(id, i + 70) * 0.05));
    const home = this.home;
    this.minder = { x: home, y: shelf + 0.5, heading: 0, size: 0.56, walked: 0, tuck: 0, paws: 0, beat: 0, ground: shelf };
    this.turn = Math.floor(vary(id, 71) * 4);
    this.wait = 1.2 + vary(id, 72) * 2;
  }

  /** Where the minder sits: at the wall side of it. */
  private get home(): number {
    return this.x + (this.x > 0 ? 3.1 : -3.1);
  }

  update(w: Watch): void {
    const { cots, minder } = this;
    this.eggs.update(w);
    const one = cots[this.turn] as Hatchling;
    if (one.up) this.woken += w.dt;
    else if ((this.wait -= w.dt) <= 0 && distance(w.youX - one.x, w.youY - one.y) < 13) {
      one.up = true;
      this.woken = 0;
    }
    this.mind(w, one);
    const pats = this.patting > 0 && Math.abs(minder.x - this.beside(one)) < 0.1 ? 1 : 0;
    for (const c of cots) c.update(w, c === one ? pats : 0);
  }

  /** At arm's length, on the side it comes from. */
  private beside(one: Hatchling): number {
    return one.x + Math.sign(this.home - this.x) * 0.72;
  }

  private mind(w: Watch, one: Hatchling): void {
    const { minder } = this;
    if (one.up && this.woken > LOOKS && this.patting <= 0) this.patting = PATS;
    const wanted = one.up && this.patting > 0;
    const to = wanted ? this.beside(one) : this.home;
    const gap = to - minder.x;
    const there = Math.abs(gap) < 0.05;
    const step = there ? 0 : Math.sign(gap) * Math.min(Math.abs(gap), PACE * w.dt);
    minder.x += step;
    minder.walked += Math.abs(step) / minder.size;
    // It faces where it is going; or whoever it is seeing to; or the eggs.
    const face = step ? -Math.sign(step) : Math.sign(minder.x - (wanted ? one.x : this.x));
    minder.heading += (face * 1.3 - minder.heading) * damp(7, w.dt);
    const pats = wanted && there;
    if (pats && (this.patting -= w.dt) <= 0) {
      one.up = false;
      // Not that one again.
      this.turn = (this.turn + 1 + Math.floor(vary(this.id, Math.round(w.time)) * (COTS.length - 1))) % COTS.length;
      this.wait = 3.5 + vary(this.id, Math.round(w.time) + 1) * 5;
    }
    minder.hands = pats ? "out" : undefined;
    minder.beat += w.dt * (pats ? 8 : 0);
    minder.tuck += ((w.jolt > 0.3 ? 0.9 : 0) - minder.tuck) * damp(w.jolt > 0.3 ? 40 : 3, w.dt);
  }

  draw(s: ShapeBatch, w: Watch): void {
    this.drawBed(s, w);
    this.eggs.draw(s, w);
    for (const c of this.cots) c.draw(s, w);
    drawCrawler(s, w, this.minder);
  }
  drawUnder(s: ShapeBatch, w: Watch): void {
    this.drawBed(s, w);
    this.eggs.drawUnder(s, w);
    shadeCrawler(s, w, this.minder);
  }
  pose(crew: Crew, w: Watch): void {
    this.eggs.pose(crew, w);
    for (const c of this.cots) crew.hatchling(c, w);
    crew.servant(this.minder, w);
  }

  /** Something soft, wound flat, and wide enough for all of them. */
  private drawBed(s: ShapeBatch, w: Watch): void {
    const { x, y } = this;
    if (!w.shows(x, y, 3)) return;
    s.shade(x, y + 0.4, 2.6, 0.4);
    s.wound(x - 2, y + 0.06, x + 2, y + 0.04, 0.17, 0.17, w.silk, 0.6, 0, 0, 1.4);
  }
}
