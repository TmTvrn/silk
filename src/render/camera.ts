/**
 * Mostly still, leaning toward the action. On a climb the action is what is
 * above you, so it looks further up the faster you go.
 */
import { clamp, damp } from "../shared/math.ts";
import type { Sim } from "../sim/sim.ts";

/** Half the least height and width of shaft that are always in the picture. */
const HALF_HEIGHT = 15.6;
const HALF_WIDTH = 11.4;
/** Rows come into being at 30: never look as high as that. */
const CEILING = 27.4;
const REST_Y = 1.2;

export class Camera {
  /** Centre x and y, half width, half height: what every shader is given. */
  readonly view = new Float32Array(4);
  y = 0;
  halfHeight = HALF_HEIGHT;
  /** World units to a pixel. */
  pixel = 0;
  /** What the options leave of the shaking, 0 to 1. */
  jolt = 1;
  /** Less rushing about: zoom, streaks and swaying things. */
  reduced = false;
  private width = 1;
  private height = 1;
  private zoom = 1;
  private trauma = 0;
  private punch = 0;
  private punchX = 0;
  private punchY = 0;

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }
  reset(): void {
    this.y = 0;
    this.zoom = 1;
    this.trauma = 0;
    this.punch = 0;
  }

  shake(k: number): void {
    this.trauma = Math.min(1, this.trauma + k * this.jolt);
  }
  /** A quick lean in toward where something landed. */
  kick(x: number, y: number, k: number): void {
    this.punch = Math.max(this.punch, k * this.jolt);
    this.punchX = x;
    this.punchY = y;
  }

  update(sim: Sim, rush: number, dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    this.punch *= Math.exp(-7 * dt);

    const l = sim.larva;
    const aspect = this.width / this.height;
    const portrait = aspect < 0.8;
    const rest = portrait ? REST_Y : 0;
    const finale = sim.act === "finale" || sim.act === "won";
    const climb = sim.act === "fight" && sim.phase === "climb" && l.state !== "dead";
    // Room to look further up, but only where there is height to spare.
    const zoom = climb && !portrait ? 1.1 + (this.reduced ? 0 : 0.05 * rush) : 1;
    this.zoom += (zoom - this.zoom) * damp(zoom > this.zoom ? 1.8 : 1.1, dt);
    const half = Math.max(HALF_HEIGHT * this.zoom, HALF_WIDTH / aspect);
    const look = finale
      ? 16 - half - rest
      : climb
        ? Math.min(CEILING - half - rest, 1.7 + 1.5 * rush + clamp((l.y + 5) * 0.12, -1.2, 0.6))
        : clamp((l.y + sim.weaver.y) * 0.05, -1, 1) * 0.7;
    this.y += (look + rest - this.y) * damp(finale ? 1.3 : climb ? 1.9 : 2.4, dt);
  }

  /** Settles what this frame sees. `t` is for the shaking. */
  frame(t: number): void {
    const aspect = this.width / this.height;
    let hh = HALF_HEIGHT * this.zoom;
    if (hh * aspect < HALF_WIDTH) hh = HALF_WIDTH / aspect;
    hh *= 1 - this.punch * 0.055;
    const tr = this.trauma * this.trauma;
    const sx = (Math.sin(t * 71) + Math.sin(t * 43 + 2)) * 0.28 * tr;
    const sy = (Math.sin(t * 83 + 1) + Math.sin(t * 57)) * 0.28 * tr;
    this.view[0] = sx + this.punchX * 0.05 * this.punch;
    this.view[1] = this.y + sy + (this.punchY - this.y) * 0.06 * this.punch;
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
