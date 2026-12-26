/**
 * Where the building has lost some of its wall, and what is out there: the town a long way down, the clouds, and the moon.
 * It is laid over the near wall and the rooms behind it once those are painted, and torn along the courses of the bricks.
 */
import { approach, clamp01 } from "../../../shared/math.ts";
import type { Sim } from "../../../sim/sim.ts";
import { GUESTS, OUTSIDE, ROW_HALF } from "../../../sim/tuning.ts";
import type { Frame } from "../../engine/compositor.ts";
import type { GL, Program } from "../../engine/gl.ts";
import { program } from "../../engine/gl.ts";
import { SCREEN_VERTEX } from "../../engine/shaders/post.ts";
import { OUTSIDE_FRAGMENT, OUTSIDE_MOST } from "./outsideShader.ts";

/** One hole. Its ends are measured up the building, not from the middle of the picture. */
interface Hole {
  side: -1 | 1;
  low: number;
  high: number;
}
const NAMES = ["uView", "uHoles", "uCount", "uTime", "uUp", "uSky", "uLow", "uSign"] as const;
/** Units below the middle of the picture at which nobody will see it again. */
const PAST = 50;

export class Outside {
  private readonly gl: GL;
  private readonly prog: Program<(typeof NAMES)[number]>;
  private readonly quad: WebGLVertexArrayObject;
  /** By whoever said that there was one. They are kept until they are out of sight, whatever the game has forgotten. */
  private readonly holes = new Map<string, Hole>();
  private readonly sent = new Float32Array(OUTSIDE_MOST * 3);
  /** How much of what hangs nearest to your eye is left, 0 to 1: it hung from the wall that has gone. */
  hung = 1;

  constructor(gl: GL) {
    this.gl = gl;
    this.prog = program(gl, SCREEN_VERTEX, OUTSIDE_FRAGMENT, NAMES);
    this.quad = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  clear(): void {
    this.holes.clear();
    this.hung = 1;
  }

  private found(who: string, side: -1 | 1, low: number, high: number, scroll: number): void {
    const had = this.holes.get(who);
    // The same place in the wall for as long as it is there: the game is up to one step ahead of the picture.
    if (had && Math.abs(had.low - low - scroll) < 1) return;
    this.holes.set(who, { side, low: low + scroll, high: high + scroll });
  }

  update(sim: Sim, dt: number): void {
    const { climbHeight, guests, landing, scroll, way } = sim;
    if (way.open) this.found(`${sim.floor}/${Math.round((landing + scroll) / 9)}`, 1, landing + OUTSIDE.STARTS, landing + climbHeight - OUTSIDE.ENDS, scroll);
    for (const g of guests) if (g.kind === "sky") this.found(`${g.id}`, g.side, g.y - ROW_HALF, g.y + ROW_HALF, scroll);
    let gap = 0;
    for (const { high, low } of this.holes.values()) gap = Math.max(gap, Math.min(high - scroll, 20) - Math.max(low - scroll, -20));
    this.hung = approach(this.hung, 1 - clamp01((gap - 6) / 10), dt);
    for (const [who, hole] of this.holes) if (hole.high - scroll < -PAST) this.holes.delete(who);
  }

  /** Those that show, with any that meet made into one. */
  private gather(scroll: number, view: Float32Array): number {
    const [bottom, top] = [(view[1] as number) - (view[3] as number) - 3, (view[1] as number) + (view[3] as number) + 3];
    let n = 0;
    for (const side of [-1, 1]) {
      const here = [...this.holes.values()].filter((h) => h.side === side && h.high - scroll > bottom && h.low - scroll < top).sort((a, b) => a.low - b.low);
      let last: Hole | null = null;
      for (const h of here) {
        if (last && h.low <= last.high + 0.1) {
          last.high = Math.max(last.high, h.high);
          this.sent[(n - 1) * 3 + 2] = last.high - scroll;
          continue;
        }
        if (n >= OUTSIDE_MOST) break;
        last = { ...h };
        this.sent.set([side, h.low - scroll, h.high - scroll], n++ * 3);
      }
    }
    return n;
  }

  draw(sim: Sim, { mood, time, view }: Readonly<Frame>): void {
    const n = this.gather(sim.scroll, view);
    if (n === 0) return;
    const { gl } = this;
    const u = this.prog.uniforms;
    gl.useProgram(this.prog.handle);
    gl.uniform4fv(u.uView, view);
    gl.uniform3fv(u.uHoles, this.sent);
    gl.uniform1i(u.uCount, n);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uUp, sim.scroll);
    gl.uniform3f(u.uSky, ...mood.moon);
    gl.uniform3f(u.uLow, ...mood.low);
    // The sign is out there too, and when a letter of it is lit the bricks near it know.
    const lit = sim.guests.find((g) => g.kind === "letter" && g.light === "lit" && Math.abs(g.y - (view[1] as number)) < (view[3] as number));
    gl.uniform4f(u.uSign, lit ? lit.side * 10.5 : 0, lit?.y ?? 0, GUESTS.LETTER.HALF_HEIGHT, lit ? 1 : 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }
}
