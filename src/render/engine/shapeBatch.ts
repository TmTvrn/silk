/**
 * Everything that is alive or moving is drawn as instanced signed-distance
 * capsules in a single painter's-order draw call: legs, body, larva, line,
 * sparks and glows. The bodies are shaded as if round, so they take light from
 * the shaft and from the fight.
 */
import type { Rgb } from "./colour.ts";
import type { GL, Program } from "./gl.ts";
import { program } from "./gl.ts";
import type { Light } from "./lights.ts";
import { sendLights } from "./lights.ts";
import { SHAPE_FRAGMENT, SHAPE_VERTEX } from "./shaders/shapes.ts";

const FLOATS = 16;
const MAX = 6000;
const UNIFORMS = ["uView", "uPx", "uSky", "uAmb", "uTime", "uLight", "uLightC"] as const;

export class ShapeBatch {
  private data = new Float32Array(FLOATS * MAX);
  private n = 0;
  /** Added to the height of everything drawn from here on. */
  offsetY = 0;
  private vao: WebGLVertexArrayObject;
  private buf: WebGLBuffer;
  private prog: Program<(typeof UNIFORMS)[number]>;
  private gl: GL;
  constructor(gl: GL) {
    this.gl = gl;
    this.prog = program(gl, SHAPE_VERTEX, SHAPE_FRAGMENT, UNIFORMS);
    this.vao = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(this.vao);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.buf = gl.createBuffer() as WebGLBuffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
    gl.bindVertexArray(null);
  }

  begin(): void {
    this.n = 0;
  }

  private put(
    ax: number, ay: number, bx: number, by: number, ra: number, rb: number, type: number,
    c: Rgb, a: number, p0: number, p1: number, p2: number, p3: number
  ): void {
    if (this.n >= MAX) return;
    const d = this.data;
    let i = this.n++ * FLOATS;
    d[i++] = ax; d[i++] = ay + this.offsetY; d[i++] = bx; d[i++] = by + this.offsetY;
    d[i++] = ra; d[i++] = rb; d[i++] = 0; d[i++] = type;
    d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i++] = a;
    d[i++] = p0; d[i++] = p1; d[i++] = p2; d[i] = p3;
  }

  /** Lit, rounded, tapered limb. */
  limb(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, rim = 0.8, gloss = 0.2, self = 0, alpha = 1): void {
    this.put(ax, ay, bx, by, ra, rb, 0, c, alpha, rim, gloss, self, 0);
  }
  /** One link of a longer limb: no end caps show at the joints. */
  tube(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, rim = 0.8, gloss = 0.2, self = 0, alpha = 1): void {
    this.put(ax, ay, bx, by, ra, rb, 0, c, alpha, rim, gloss, self, 1);
  }
  ball(x: number, y: number, r: number, c: Rgb, rim = 0.8, gloss = 0.2, self = 0, alpha = 1): void {
    this.put(x, y, x, y, r, r, 0, c, alpha, rim, gloss, self, 0);
  }
  glow(x: number, y: number, r: number, c: Rgb, a: number): void {
    this.put(x, y, x, y, r, r, 1, c, a, 0, 0, 0, 0);
  }
  glowLine(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, a: number): void {
    this.put(ax, ay, bx, by, ra, rb, 1, c, a, 0, 0, 0, 0);
  }
  /** `add` 0 is opaque ink, 1 is pure light. `fade` is the alpha at the far end. */
  line(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, a: number, add = 0, fade = 1): void {
    this.put(ax, ay, bx, by, ra, rb, 2, c, a, add, fade, 0, 0);
  }
  ring(x: number, y: number, r: number, w: number, c: Rgb, a: number): void {
    this.put(x, y, x, y, r, w, 3, c, a, 0, 0, 0, 0);
  }
  shade(x: number, y: number, r: number, a: number, c: Rgb = [0, 0, 0]): void {
    this.put(x, y, x, y, r, r, 4, c, a, 0, 0, 0, 0);
  }
  /** A patch of slime on a wall; `into` is the direction of the shaft from it. */
  slime(x: number, y: number, into: number, seed: number, age: number, grow: number, c: Rgb): void {
    this.put(x, y, x, y, 2.9, 0, 6, c, 1, into, seed, age, grow);
  }
  /** One wing of a moth. (xx, xy) runs from the root to the tip, (yx, yy) across it. */
  wing(x: number, y: number, xx: number, xy: number, yx: number, yy: number, hind: boolean, wet: number, flex: number, seed: number, c: Rgb, alpha: number): void {
    this.put(x, y, x + xx, y + xy, yx, yy, 7, c, alpha, hind ? 1 : 0, wet, flex, seed);
  }
  spool(ax: number, ay: number, bx: number, by: number, r: number, c: Rgb, spin: number, gold: number, wear: number, tension: number): void {
    this.put(ax, ay, bx, by, r, r, 5, c, 1, spin, gold, wear, tension);
  }

  /** Two strands of silk twisted together, if you are near enough to see it. `along` is how far from its end this piece begins, and `twist` how many turns to a unit. */
  cord(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, a: number, add: number, along: number, twist: number): void {
    this.put(ax, ay, bx, by, ra, rb, 10, c, a, add, 1, along, twist);
  }

  /** One piece of a longer streak of light, soft at its edges and square at its ends, so that nothing shows at the joints. `ab` and `bb` are how strong it is at each end. */
  ribbon(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, ab: number, bb: number, add = 1): void {
    this.put(ax, ay, bx, by, ra, rb, 11, c, 1, add, ab, bb, 0);
  }

  flush(view: Float32Array, px: number, sky: Rgb, amb: Rgb, lights: readonly Light[], time: number): void {
    if (this.n === 0) return;
    const gl = this.gl;
    const u = this.prog.uniforms;
    gl.useProgram(this.prog.handle);
    gl.uniform4fv(u.uView, view);
    gl.uniform1f(u.uPx, px);
    gl.uniform3f(u.uSky, sky[0], sky[1], sky[2]);
    gl.uniform3f(u.uAmb, amb[0], amb[1], amb[2]);
    gl.uniform1f(u.uTime, time);
    sendLights(gl, this.prog, lights);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * FLOATS);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.bindVertexArray(null);
    this.n = 0;
  }
}
