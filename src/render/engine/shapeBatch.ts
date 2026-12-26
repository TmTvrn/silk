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
import type { Mood } from "./mood.ts";
import { SHAPE_FRAGMENT, SHAPE_VERTEX } from "./shaders/shapes.ts";

const FLOATS = 16;
const MAX = 6000;
/** Kinds of cut-out. */
export const STAR = 0;
export const MOON = 1;
export const LEAF = 2;
export const DROP = 3;
export const KEY = 4;
export const CASE = 5;
export const SPLINTER = 6;
export const TUFT = 7;
export const CRUMB = 8;
const UNIFORMS = ["uView", "uPx", "uSky", "uAmb", "uFog", "uLow", "uFar", "uTime", "uLight", "uLightC"] as const;
const NONE: Rgb = [0, 0, 0];
/** How many ends of threads are remembered, so that the twist carries on into the next piece of each: a web is drawn several strands at a time. */
const ENDS = 6;

/** Whether something is the color of silk: pale, and a little warm. */
const isSilk = ([r, g, b]: Rgb): boolean => r > 0.3 && g < r && g > r * 0.83 && b < g && b > r * 0.66;
/** Turns to a unit of a thread this thick: a thick one is laid more slowly. */
export const twistOf = (r: number): number => 0.24 / Math.max(r, 0.015);

export class ShapeBatch {
  private readonly max: number;
  private readonly data: Float32Array;
  private n = 0;
  /** Added to the height of everything drawn from here on. */
  offsetY = 0;
  /** Where the last few pieces of thread ended, and how much of the thread there was by then: x, y and length in turn. */
  private readonly ends = new Float64Array(ENDS * 3).fill(Infinity);
  private nextEnd = 0;
  private vao: WebGLVertexArrayObject;
  private buf: WebGLBuffer;
  private prog: Program<(typeof UNIFORMS)[number]>;
  private gl: GL;
  /** `twin` is another one to share a shader with, for things drawn at some other depth. */
  constructor(gl: GL, max = MAX, twin?: ShapeBatch) {
    this.gl = gl;
    this.max = max;
    this.data = new Float32Array(FLOATS * max);
    this.prog = twin?.prog ?? program(gl, SHAPE_VERTEX, SHAPE_FRAGMENT, UNIFORMS);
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
    this.ends.fill(Infinity);
  }

  private put(
    ax: number, ay: number, bx: number, by: number, ra: number, rb: number, type: number,
    c: Rgb, a: number, p0: number, p1: number, p2: number, p3: number, more = 0
  ): void {
    if (this.n >= this.max) return;
    const d = this.data;
    let i = this.n++ * FLOATS;
    d[i++] = ax; d[i++] = ay + this.offsetY; d[i++] = bx; d[i++] = by + this.offsetY;
    d[i++] = ra; d[i++] = rb; d[i++] = more; d[i++] = type;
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
  /** `add` 0 is opaque ink, 1 is pure light. `fade` is the alpha at the far end. Anything thin and long and the color of silk is spun, piece after piece. */
  line(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, a: number, add = 0, fade = 1): void {
    if (add <= 0.3 && ra < 0.1 && isSilk(c) && this.spin(ax, ay, bx, by, ra, rb, c, a, add, fade)) return;
    this.put(ax, ay, bx, by, ra, rb, 2, c, a, add, fade, 0, 0);
  }
  /** Draws it as thread, if it is long enough to be one or goes on from one. */
  private spin(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, a: number, add: number, fade: number): boolean {
    const { ends } = this;
    let from = -1;
    for (let i = 0; i < ENDS * 3 && from < 0; i += 3) {
      if (Math.abs((ends[i] as number) - ax) < 1e-3 && Math.abs((ends[i + 1] as number) - ay) < 1e-3) from = i;
    }
    const long = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
    if (from < 0 && long < 0.16) return false;
    const along = from < 0 ? 0 : (ends[from + 2] as number);
    if (from < 0) {
      from = this.nextEnd * 3;
      this.nextEnd = (this.nextEnd + 1) % ENDS;
    }
    ends[from] = bx;
    ends[from + 1] = by;
    ends[from + 2] = along + long;
    this.cord(ax, ay, bx, by, ra, rb, c, a, add, along, twistOf(ra), 0.7, fade);
    return true;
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
  /** A flat thing on a thread: `r` half its height, `turn` how far round it has swung, `a` how far it leans. */
  cutout(kind: number, x: number, y: number, r: number, turn: number, a: number, c: Rgb, alpha = 1, gloss = 0.3, self = 0): void {
    const [ca, sa] = [Math.cos(a) * r, Math.sin(a) * r];
    const wide = Math.cos(turn);
    this.put(x, y, x + ca * wide, y + sa * wide, -sa, ca, 14, c, alpha, kind, gloss, self, Math.sin(turn));
  }
  /** One link of her, in pen and wash, from joint to joint. `low` is the light that catches its underside; `along` is how far down the limb it begins, so that the strokes carry on from the last one; `tone` is how much of it is left pale. */
  shell(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, low: Rgb, rim: number, gloss: number, hair: number, along: number, tone = 0.5): void {
    this.put(ax, ay, bx, by, ra, rb, 8, low, 1, rim, gloss, Math.max(hair, 1e-3), along, tone);
  }
  /** The same, with rounded ends: a plate of her rather than a limb. */
  plate(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, low: Rgb, rim: number, gloss: number, tone = 0.5): void {
    this.put(ax, ay, bx, by, ra, rb, 8, low, 1, rim, gloss, -1e-3, 0, tone);
  }
  /** A long piece of her drawn whole, from root to tip: a bone, a knuckle, a hook, a binding, a cloth. The kinds are in shaders/shell.ts. `r` is the paper to either side of it, `bow` how far it bends (or how far a cloth hangs), `over` what that adds to the paper, and `own` which of them it is: no two were cut alike. */
  carved(kind: number, ax: number, ay: number, bx: number, by: number, ra: number, rb: number, low: Rgb, bow: number, over: number, own: number, tone = 0.5): void {
    this.put(ax, ay, bx, by, ra, rb, 8, low, 1, kind, bow, Math.max(over, 1e-3), own, tone);
  }
  /** A piece of her drawn whole. (xx, xy) is half of it across and (yx, yy) half of it toward her head; what `b`, `c` and `d` mean is in shaders/carapace.ts, with the kinds. */
  drawn(kind: number, x: number, y: number, xx: number, xy: number, yx: number, yy: number, low: Rgb, b = 0, c = 0, d = 0): void {
    this.put(x, y, x + xx, y + xy, yx, yy, 15, low, 1, kind, b, c, d);
  }
  /** What a long thin thing keeps the light off. `fade` is how much of it is left at the far end. */
  cast(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, a: number, fade = 1): void {
    this.put(ax, ay, bx, by, ra, rb, 9, NONE, a, fade, 0, 0, 0);
  }
  spool(ax: number, ay: number, bx: number, by: number, r: number, c: Rgb, spin: number, gold: number, wear: number, tension: number): void {
    this.put(ax, ay, bx, by, r, r, 5, c, 1, spin, gold, wear, tension);
  }

  /** Spun silk, whose plies and loose hairs show if you are near enough to see them. `along` is how far from its end this piece begins, `twist` how many turns to a unit, `fuzz` how much of it has come loose, and `fade` the alpha at the far end. */
  cord(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, a: number, add: number, along: number, twist: number, fuzz = 1, fade = 1): void {
    this.put(ax, ay, bx, by, ra, rb, 10, c, a, add, fade, along, twist, fuzz);
  }
  /** A pearl on a thread, or a drop of dew as good as one. `self` is the light inside. */
  pearl(x: number, y: number, r: number, c: Rgb, self = 0, alpha = 1): void {
    this.put(x, y, x, y, r, r, 16, c, alpha, self, 0, 0, 0);
  }
  /** A tiny piece of something that came off something, tumbling. `own` is which piece: no two broke alike. */
  scrap(kind: number, x: number, y: number, r: number, turn: number, a: number, c: Rgb, own: number, alpha = 1, self = 0): void {
    const [ca, sa] = [Math.cos(a) * r, Math.sin(a) * r];
    const wide = Math.cos(turn);
    // Across is what turns away, so that a splinter keeps its length.
    this.put(x, y, x + ca, y + sa, -sa * wide, ca * wide, 14, c, alpha, kind, 0.2, self, Math.sin(turn), own);
  }

  /** One piece of a longer streak of light, soft at its edges and square at its ends, so that nothing shows at the joints. `ab` and `bb` are how strong it is at each end. */
  ribbon(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, ab: number, bb: number, add = 1): void {
    this.put(ax, ay, bx, by, ra, rb, 11, c, 1, add, ab, bb, 0);
  }

  /** A paper lantern from its foot to its neck. `yaw` turns it, `lit` is how well it burns, `flare` moves the flame, `load` is how hard it is being pulled. */
  paper(ax: number, ay: number, bx: number, by: number, r: number, c: Rgb, yaw: number, lit: number, flare: number, load: number): void {
    this.put(ax, ay, bx, by, r, r, 12, c, 1, yaw, lit, flare, load);
  }
  /** A limb wound in silk, `threads` of it to a unit; `turn` is how far round it has gone and `self` the light inside. */
  wound(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, c: Rgb, rim: number, turn: number, self: number, threads: number, alpha = 1): void {
    this.put(ax, ay, bx, by, ra, rb, 13, c, alpha, rim, turn, self, threads);
  }

  /** Draws them. `far` is how much air there is between them and you. */
  flush(view: Float32Array, px: number, { moon, ambient, fog, low }: Mood, lights: readonly Light[], time: number, far = 0): void {
    if (this.n === 0) return;
    const gl = this.gl;
    const u = this.prog.uniforms;
    gl.useProgram(this.prog.handle);
    gl.uniform4fv(u.uView, view);
    gl.uniform1f(u.uPx, px);
    gl.uniform3f(u.uSky, moon[0], moon[1], moon[2]);
    gl.uniform3f(u.uAmb, ambient[0], ambient[1], ambient[2]);
    gl.uniform3f(u.uFog, fog[0], fog[1], fog[2]);
    gl.uniform3f(u.uLow, low[0], low[1], low[2]);
    gl.uniform1f(u.uFar, far);
    gl.uniform1f(u.uTime, time);
    sendLights(gl, this.prog, lights);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    // A fresh one each time: this happens several times a frame, and writing over the last would mean waiting for it to be drawn.
    gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW, 0, this.n * FLOATS);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.bindVertexArray(null);
    this.n = 0;
  }
}
