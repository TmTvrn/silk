/**
 * Lights out. Somewhere up the shaft she is singing to them, and all that you
 * can see of it is her eyes: nearly shut, and going from side to side. When the
 * tune stops so do they. Then they open, and look.
 */
import { clamp, damp, ease } from "../../shared/math.ts";
import { isDark } from "../../sim/hush.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";

/** The same eight as she has by day (eyes.ts), a good deal further off: across, up, and how big. */
const EYES = [[0.92, 0, 0.62], [2.02, 0.08, 0.27], [2.62, 0.62, 0.15], [1.86, 0.9, 0.13]] as const;
const WARM: Rgb = [0.95, 0.66, 0.34];
const COLD: Rgb = [0.86, 0.95, 1];
const PIT: Rgb = [0.004, 0.005, 0.012];
/** How long she looks at whoever it was. */
const STARES = 1.3;

export class NightEyes {
  private there = 0;
  /** 0 shut and 1 wide; how cold they are; and how far off the level her head is. */
  private open = 0;
  private cold = 0;
  private tilt = 0;
  private x = 0;
  /** Where the middles of them are, -1 to 1 each way. */
  private lookX = 0;
  private lookY = -0.4;
  /** Seconds of looking at you left. */
  private stare = 0;
  private t = 0;
  /** How far up the picture they are. */
  private y = 0;

  /** It was you. */
  hear(): void {
    this.stare = STARES;
  }

  update(sim: Sim, dt: number): void {
    const { larva: l, weaver: w } = sim;
    this.t += dt;
    const { t } = this;
    this.there += ((isDark(sim) ? 1 : 0) - this.there) * damp(isDark(sim) ? 1.6 : 6, dt);
    if (this.there < 0.01) return;
    this.stare = Math.max(0, this.stare - dt);
    const listens = w.mode === "listens";
    const found = this.stare > 0;
    const sings = !listens && !found && w.mode !== "stops";
    // Half shut for the tune; caught there when it breaks off; and then all at once.
    const open = listens || found ? 1 : sings ? 0.3 + 0.08 * Math.sin(t * 1.7) : 0.42;
    this.open += (open - this.open) * damp(open > this.open ? 26 : 4, dt);
    this.cold += ((listens || found ? 1 : 0) - this.cold) * damp(listens ? 14 : 2.5, dt);
    if (sings) {
      this.x += (w.x + 1.5 * Math.sin(t * 0.86) - this.x) * damp(2, dt);
      this.tilt += (0.2 * Math.cos(t * 0.86) - this.tilt) * damp(3, dt);
    }
    // One place, and then another, and never in between.
    const scan = [-0.9, 0.7, -0.2, 0.95, -0.6][Math.floor(t * 1.9) % 5] as number;
    const toX = found ? clamp((l.x - this.x) * 0.2, -1, 1) : listens ? scan : 0;
    const toY = found ? -0.8 : listens ? -0.45 : -0.3;
    const k = damp(listens || found ? 24 : 4, dt);
    this.lookX += (toX - this.lookX) * k;
    this.lookY += (toY - this.lookY) * k;
  }

  /** How much you can see, at this height, of a line that goes up to her: none of it by the time it gets there. */
  readonly shows = (y: number): number => 1 - this.there * ease((y - this.y + 3.2) / 2.2);

  /** `high` is the top of the picture: that is as near as she comes. */
  draw(s: ShapeBatch, high: number): void {
    const { cold, lookX, lookY, open, there, tilt, x } = this;
    if (there < 0.02) return;
    const y = (this.y = high - 4.6 + 0.12 * Math.sin(this.t * 1.7) * (1 - cold));
    const c = Math.cos(tilt);
    const n = Math.sin(tilt);
    const colour = mix3(WARM, COLD, cold);
    const bright = there * (0.62 + 0.38 * cold);
    // It is a little darker there than it is anywhere else.
    s.shade(x, y + 0.6, 5.4, 0.72 * there, PIT);
    for (const [ex, ey, r] of EYES) {
      for (const o of [-1, 1]) {
        const px = x + (o * ex * c - ey * n);
        const py = y + (o * ex * n + ey * c);
        const h = Math.max(0.05, r * ease(open));
        const half = Math.max(0, r * 0.95 - h);
        // Shut, they are two slits that turn up at the outside, the way anybody's are who is singing.
        const slope = o * 0.22 * (1 - open);
        s.glow(px, py, r * (2.4 + 1.3 * cold), colour, (0.15 + 0.07 * cold) * bright);
        s.line(px - half * c, py - half * (n - slope), px + half * c, py + half * (n + slope), h, h, colour, bright, 0.4);
        if (r < 0.2 || open < 0.2) continue;
        const pupil = Math.min(h * 0.8, r * (0.56 - 0.2 * cold));
        const reach = (r - pupil) * 0.8;
        s.line(px + lookX * reach, py + lookY * Math.min(reach, h - pupil), px + lookX * reach, py + lookY * Math.min(reach, h - pupil), pupil, pupil, PIT, there);
        s.line(px + lookX * reach - r * 0.18, py + r * 0.24 * open, px + lookX * reach - r * 0.18, py + r * 0.24 * open, r * 0.12, r * 0.12, COLD, bright, 0.5);
      }
    }
  }
}
