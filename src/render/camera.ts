/**
 * Mostly still, leaning toward the action. On a climb the action is what is
 * above you, so it looks further up the faster you go. It has a little weight of
 * its own: it is late to follow, it gives when it is knocked, and it feels her
 * step.
 */
import { clamp, ease } from "../shared/math.ts";
import { isListening } from "../sim/hush.ts";
import { FALL, RESCUE } from "../sim/tuning.ts";
import { Spring } from "../shared/spring.ts";
import type { Sim } from "../sim/sim.ts";

/** Half the least height and width of shaft that are always in the picture. */
const HALF_HEIGHT = 15.6;
const HALF_WIDTH = 11.4;
/** Rows come into being at 30: never look as high as that. */
const CEILING = 27.4;
const REST_Y = 1.2;
/** On the way down it takes in this much more, and in front of the last strand of her line so much less. */
const FALLING = 1.12;
const LAST_STRAND = 0.9;
/** The furthest a knock may push it: past this the walls would leave the picture. */
const MOST = 0.6;

export class Camera {
  /** Centre x and y, half width, half height: what every shader is given. */
  readonly view = new Float32Array(4);
  halfHeight = HALF_HEIGHT;
  /** World units to a pixel. */
  pixel = 0;
  /** What the options leave of the shaking, 0 to 1. */
  jolt = 1;
  /** Less rushing about: zoom, streaks and swaying things. */
  reduced = false;
  private width = 1;
  private height = 1;
  private trauma = 0;
  private readonly rise = new Spring(2.4);
  private close = 0;
  private readonly descent = new Spring(12);
  private readonly lean = new Spring(3.2);
  private readonly zoom = new Spring(2);
  private readonly punch = new Spring(15);
  private readonly pushX = new Spring(17);
  private readonly pushY = new Spring(17);
  /** Slower than a knock: it is her weight, coming down the walls. */
  private readonly tread = new Spring(9);
  private lastStep = 0;
  /** How much it is only breathing, 0 to 1. */
  private readonly calm = new Spring(1.4);

  constructor() {
    this.reset();
  }

  get y(): number {
    // Split the extra space between a pan and a wider view so she stays in sight.
    return this.rise.at - this.descent.at * 0.5 - this.close;
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }
  reset(): void {
    for (const spring of [this.rise, this.descent, this.lean, this.punch, this.pushX, this.pushY, this.tread, this.calm]) spring.set(0);
    this.close = 0;
    this.zoom.set(1);
    this.trauma = 0;
  }

  shake(k: number): void {
    this.trauma = Math.min(1, this.trauma + k * this.jolt);
  }
  /** A quick lean in toward where something landed. */
  kick(x: number, y: number, k: number): void {
    const more = Math.max(0, k * this.jolt - this.punch.at);
    this.punch.knock(more);
    this.nudge(clamp(x * 0.045, -0.4, 0.4) * more, clamp((y - this.y) * 0.05, -0.5, 0.5) * more);
  }
  /** Pushed this far, this way, and let back. */
  nudge(x: number, y: number): void {
    this.pushX.knock(x * this.jolt);
    this.pushY.knock(y * this.jolt);
  }

  update(sim: Sim, rush: number, dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    for (const spring of [this.punch, this.pushX, this.pushY, this.tread]) spring.to(0, dt);
    this.feelHerStep(sim);

    const l = sim.larva;
    const falling = sim.falling.speed;
    const aspect = this.width / this.height;
    const portrait = aspect < 0.8;
    const rest = portrait ? REST_Y : 0;
    const finale = sim.act === "finale" || sim.act === "won";
    const climb = sim.act === "fight" && sim.phase === "climb" && l.state !== "dead";
    // It steps back to look further up. An upright phone is so tall that it has already.
    const zoom = climb ? 1.1 + (this.reduced ? 0 : 0.05 * rush) : this.elsewhere(sim);
    // It leans in on a thing slowly: you are not to notice until you are there.
    this.zoom.rate = zoom < 1 ? 1 : zoom > this.zoom.at ? 3.4 : 2.1;
    this.zoom.to(zoom, dt);
    const half = Math.max(HALF_HEIGHT * this.zoom.at, HALF_WIDTH / aspect);
    const flying = l.state === "fling" || l.state === "soar" || l.state === "zip";
    const ahead = flying && !this.reduced ? clamp(l.vy * 0.014, -0.4, 0.5) : 0;
    const look = finale
      ? 16 - half - rest
      : climb
        ? Math.min(CEILING - half - rest, 1.7 + 1.5 * rush + clamp((l.y + 5) * 0.12, -1.2, 0.6) + ahead)
        : clamp((l.y + sim.weaver.y) * 0.05, -1, 1) * 0.7 + ahead;
    this.rise.rate = finale ? 2.2 : climb ? 3.6 : 4.4;
    this.rise.to(look + rest, dt);
    // Leave room below the head for the tail and the time it takes to follow.
    // Keep following through a leap or slip. Let the spring settle on the way up.
    // Aim for 82% down the picture. Half the extra height comes from zoom.
    const depth = (this.rise.at - l.y - half * 0.64) / 0.82;
    const follow = (sim.act === "fight" || sim.act === "sleep") && l.state !== "dead";
    this.descent.to(follow ? Math.max(0, depth) : 0, dt);
    // As she reaches you, bring the knot closer without moving the lower edge.
    const time = sim.weaver.modeTime;
    const focus = sim.rescue && !this.reduced ? ease((time - 0.18) / RESCUE.FALL) * (1 - ease((time - RESCUE.TIED) / 0.5)) : 0;
    this.close = focus * this.descent.at * 0.38;
    // A little toward where you are, and where you will be.
    this.lean.to(this.reduced || finale ? 0 : clamp(l.x * 0.022 + (flying ? l.vx * 0.008 : 0), -0.42, 0.42), dt);
    this.calm.to(isListening(sim) || sim.act === "sleep" || (sim.act === "fight" && sim.phase === "rest") ? 1 : 0, dt);
    // Air going past it, or its own weight on the end of something.
    if (sim.phase === "fall") this.trauma = Math.max(this.trauma, 0.2 * this.jolt * (falling / FALL.SPEED));
  }

  /** Over her, and on the way down. Everywhere else it stands where it always stands. */
  private elsewhere({ act, phase, cut, falling }: Sim): number {
    if (act !== "fight" || this.reduced) return 1;
    if (phase === "cut") return cut.left <= 1 ? LAST_STRAND : 1;
    return phase === "fall" ? 1 + (FALLING - 1) * Math.min(1, falling.speed / FALL.SPEED) : 1;
  }

  /** Every time she takes a new hold and hauls, the whole shaft gives by a finger's width. */
  private feelHerStep({ weaver: w, act }: Sim): void {
    const step = Math.floor(w.stride * 2);
    if (step !== this.lastStep && act === "fight" && !this.reduced) this.tread.knock(-0.085);
    this.lastStep = step;
  }

  /** Settles what this frame sees. `t` is for the shaking and the breathing. */
  frame(t: number): void {
    const aspect = this.width / this.height;
    const breath = this.reduced ? 0 : this.calm.at;
    let hh = HALF_HEIGHT * this.zoom.at;
    if (hh * aspect < HALF_WIDTH) hh = HALF_WIDTH / aspect;
    hh += this.descent.at * 0.5 - this.close;
    hh *= 1 - clamp(this.punch.at, 0, 1.1) * 0.05 - breath * 0.005 * (1 + Math.sin(t * 0.62));
    const tr = this.trauma * this.trauma;
    const sx = (Math.sin(t * 71) + Math.sin(t * 43 + 2)) * 0.25 * tr;
    const sy = (Math.sin(t * 83 + 1) + Math.sin(t * 57)) * 0.25 * tr;
    this.view[0] = sx + this.lean.at + clamp(this.pushX.at, -MOST, MOST);
    this.view[1] = this.y + sy + clamp(this.pushY.at, -MOST, MOST) + this.tread.at + breath * 0.1 * Math.sin(t * 0.62 + 0.9);
    this.view[2] = hh * aspect;
    this.view[3] = hh;
    this.halfHeight = hh;
    this.pixel = (hh * 2) / this.height;
  }

  /** World position to a fraction of the window, from the top left. */
  project(x: number, y: number): { x: number; y: number } {
    const [cx, cy, hw, hh] = this.view as unknown as [number, number, number, number];
    return { x: 0.5 + (x - cx) / (2 * hw), y: 0.5 - (y - cy) / (2 * hh) };
  }
}
