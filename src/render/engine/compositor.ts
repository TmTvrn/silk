/** Lights the painted relief layers and grades the finished frame. */
import type { Job } from "../../shared/job.ts";
import { clamp } from "../../shared/math.ts";
import type { GL, Program, Target } from "./gl.ts";
import { dispose, program, reliefTexture, target } from "./gl.ts";
import type { Light } from "./lights.ts";
import { sendLights } from "./lights.ts";
import type { Mood } from "./mood.ts";
import type { Relief } from "./relief.ts";
import type { Photograph } from "../stage/stage.ts";
import type { ShapeBatch } from "./shapeBatch.ts";
import { FIGURE_FRAGMENT } from "./shaders/figure.ts";
import { HANDMADE_FRAGMENT } from "./shaders/handmade.ts";
import { BLOOM_DOWN_FRAGMENT, BLOOM_UP_FRAGMENT, GRADE_FRAGMENT, SCREEN_VERTEX } from "./shaders/post.ts";
import { WALL_FRAGMENT } from "./shaders/wall.ts";

export interface LayerPlacement {
  left: number;
  scroll: number;
  mirror?: boolean;
  bump: number;
  fog: number;
  light: number;
  lamps: number;
  alpha?: number;
  sway?: number;
  /** How far back its hollows go, in world units, and so how much they slide as you pass: left out, not at all. */
  depth?: number;
  /** Out of reach of any light but the moon and the lamps. */
  unlit?: boolean;
  /** The only part of the world it may be drawn in: x from, x to, y from, y to. */
  clip?: readonly [number, number, number, number];
}

/** A loose piece: one picture of one thing, by its middle. */
export interface PiecePlacement extends Omit<LayerPlacement, "left" | "scroll" | "sway" | "depth"> {
  x: number;
  y: number;
  /** How far round it is, in radians, and how many times its own size. */
  angle?: number;
  size?: number;
}

export interface Danger {
  x: number;
  halfWidth: number;
  strength: number;
  top: number;
}

/** What is the same for every layer of one frame. */
export interface Frame {
  view: Float32Array;
  mood: Mood;
  lights: readonly Light[];
  danger: Danger;
  time: number;
  /** For anyone who asked for less motion. */
  still: boolean;
}

export interface Layer {
  tex: WebGLTexture;
  /** What it is made of. */
  tone: WebGLTexture;
  /** Size in texels and in world units. */
  cols: number;
  rows: number;
  width: number;
  height: number;
  real: boolean;
}

const WALL = [
  "uTone", "uView", "uMoon", "uAmb", "uFog", "uLow", "uWarm", "uDanger", "uTime", "uRays", "uLight", "uLightC",
  "uTile", "uMirror", "uBump", "uClose", "uDepth", "uMix", "uSway", "uDraught", "uTurn", "uOnce"
] as const;
/** How far cloth, twigs and hanging things stir in the draught, in world units. */
const STIR = 0.2;
const DOWN = ["uTexel", "uThr"] as const;
const UP = ["uTexel", "uK"] as const;
const FIGURE = ["uOff", "uCast", "uAir", "uFog", "uLow"] as const;
/** How far a modelled figure's shadow falls on the wall behind it, in world units, how blurred it is there and how dark. */
const CAST = { x: 0.55, y: -0.9, blur: 0.3, dark: 0.55 } as const;
const HANDMADE = ["uPx", "uFrom", "uSky"] as const;
const GRADE = ["uBloom", "uPost", "uShade", "uTime", "uRes"] as const;

export class Compositor {
  private readonly gl: GL;
  private readonly wall: Program<(typeof WALL)[number]>;
  private readonly down: Program<(typeof DOWN)[number]>;
  private readonly up: Program<(typeof UP)[number]>;
  private readonly grade: Program<(typeof GRADE)[number]>;
  private readonly picture: Program<(typeof FIGURE)[number]>;
  private readonly handmade: Program<(typeof HANDMADE)[number]>;
  private readonly quad: WebGLVertexArrayObject;
  private scene: Target | null = null;
  /** Where whatever is to be laid in as one thing is drawn first. */
  private apart: Target | null = null;
  private chain: Target[] = [];
  private readonly hdr: boolean;
  private frame!: Frame;
  /** Whether the wall shader has this frame's lights, or none. */
  private lit = false;

  constructor(gl: GL) {
    this.gl = gl;
    this.hdr = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    this.wall = program(gl, SCREEN_VERTEX, WALL_FRAGMENT, WALL);
    this.down = program(gl, SCREEN_VERTEX, BLOOM_DOWN_FRAGMENT, DOWN);
    this.up = program(gl, SCREEN_VERTEX, BLOOM_UP_FRAGMENT, UP);
    this.grade = program(gl, SCREEN_VERTEX, GRADE_FRAGMENT, GRADE);
    this.picture = program(gl, SCREEN_VERTEX, FIGURE_FRAGMENT, FIGURE);
    this.handmade = program(gl, SCREEN_VERTEX, HANDMADE_FRAGMENT, HANDMADE);
    // Every shader reads its picture from the first unit, which is the default; these are the only seconds.
    gl.useProgram(this.grade.handle);
    gl.uniform1i(this.grade.uniforms.uBloom, 1);
    gl.useProgram(this.wall.handle);
    gl.uniform1i(this.wall.uniforms.uTone, 1);
    this.quad = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  /** Sends a painted layer to the card, a band at a time. */
  *upload(r: Relief): Job<Layer> {
    const tex = yield* reliefTexture(this.gl, r.data, r.cols, r.rows);
    const tone = yield* reliefTexture(this.gl, r.tone, r.toneCols, r.toneRows);
    return { tex, tone, cols: r.cols, rows: r.rows, width: r.width, height: r.height, real: r.real ?? false };
  }
  release(l: Layer): void {
    this.gl.deleteTexture(l.tex);
    this.gl.deleteTexture(l.tone);
  }

  resize(w: number, h: number): void {
    const gl = this.gl;
    if (this.scene) dispose(gl, this.scene);
    for (const t of this.chain) dispose(gl, t);
    if (this.apart) dispose(gl, this.apart);
    this.scene = target(gl, w, h, this.hdr);
    this.apart = target(gl, w, h, this.hdr);
    this.chain = [];
    let cw = w;
    let ch = h;
    for (let i = 0; i < 6; i++) {
      cw = Math.max(2, cw >> 1);
      ch = Math.max(2, ch >> 1);
      this.chain.push(target(gl, cw, ch, this.hdr));
    }
  }

  begin(frame: Frame): void {
    const gl = this.gl;
    this.frame = frame;
    const { fog } = frame.mood;
    const s = this.scene as Target;
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.framebuffer);
    gl.viewport(0, 0, s.width, s.height);
    gl.clearColor(fog[0] * 0.2, fog[1] * 0.2, fog[2] * 0.2, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    // What every layer has in common is sent once.
    const { view, mood: m, danger, lights, time, still } = frame;
    const u = this.wall.uniforms;
    gl.useProgram(this.wall.handle);
    gl.uniform4fv(u.uView, view);
    gl.uniform3f(u.uMoon, ...m.moon);
    gl.uniform3f(u.uAmb, ...m.ambient);
    gl.uniform3f(u.uFog, ...m.fog);
    gl.uniform3f(u.uLow, ...m.low);
    gl.uniform3f(u.uWarm, ...m.warm);
    gl.uniform4f(u.uDanger, danger.x, danger.halfWidth, danger.strength, danger.top);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uRays, m.rays);
    gl.uniform1f(u.uDraught, still ? STIR * 0.25 : STIR);
    sendLights(gl, this.wall, lights);
    this.lit = true;
  }

  draw(layer: Layer, o: LayerPlacement): void {
    this.paint(layer, o, layer.width, layer.height, [0, 0, 1, 0]);
  }

  /** Draws one loose piece, turned as far as you like. */
  piece(layer: Layer, { x, y, angle = 0, size = 1, clip, ...o }: PiecePlacement): void {
    const [w, h] = [layer.width * size, layer.height * size];
    const r = Math.hypot(w, h) / 2;
    const [x0, x1, y0, y1] = clip ?? [-Infinity, Infinity, -Infinity, Infinity];
    this.paint(layer, { ...o, left: (o.mirror ? w : -w) / 2, scroll: h / 2, clip: [Math.max(x0, x - r), Math.min(x1, x + r), Math.max(y0, y - r), Math.min(y1, y + r)] }, w, h, [x, y, Math.cos(angle), Math.sin(angle)], true);
  }

  private paint(layer: Layer, o: LayerPlacement, width: number, height: number, turn: readonly [number, number, number, number], once = false): void {
    const gl = this.gl;
    const { mood: m, lights } = this.frame;
    if (o.clip && !this.clipTo(o.clip)) return;
    const u = this.wall.uniforms;
    gl.useProgram(this.wall.handle);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, layer.tone);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, layer.tex);
    gl.uniform4f(u.uTile, width, height, o.left, o.scroll % height);
    gl.uniform4f(u.uTurn, ...turn);
    gl.uniform1f(u.uOnce, once ? 1 : 0);
    gl.uniform1f(u.uMirror, o.mirror ? -1 : 1);
    gl.uniform1f(u.uBump, o.bump);
    // How many of its texels go to a world unit, how many times too fine it is for the window, and whether there is more to see in it.
    const fine = layer.cols / width;
    const pixels = (this.scene as Target).height / ((this.frame.view[3] as number) * 2);
    gl.uniform3f(u.uClose, fine, Math.max(0, Math.log2(fine / pixels)), layer.real ? 1 : 0);
    gl.uniform1f(u.uDepth, o.depth ?? 0);
    gl.uniform4f(u.uMix, o.fog, o.light, o.lamps * m.lamps, o.alpha ?? 1);
    gl.uniform1f(u.uSway, o.sway ?? 0);
    if (this.lit !== !o.unlit) {
      this.lit = !o.unlit;
      sendLights(gl, this.wall, this.lit ? lights : []);
    }
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (o.clip) gl.disable(gl.SCISSOR_TEST);
  }

  /** Goes on painting the scene, after something else has had the card. */
  resume(): void {
    const { gl } = this;
    const { framebuffer, height, width } = this.scene as Target;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.viewport(0, 0, width, height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Lays in a picture that has just been taken, over the shadow it throws. `air` is how much of it there is in front, and `cast` how dark the shadow is, 0 to 1. */
  figure({ bottom, height, left, texture, there, width }: Photograph, { air = 0, cast = 1, clip }: { air?: number; cast?: number; clip?: NonNullable<LayerPlacement["clip"]> } = {}): void {
    const { gl } = this;
    this.resume();
    if (clip && !this.clipTo(clip)) return;
    const { width: w, height: h } = this.scene as Target;
    const unit = h / ((this.frame.view[3] as number) * 2);
    const { fog, low } = this.frame.mood;
    const foot = (this.frame.view[1] as number) + (bottom - h / 2) / unit;
    const u = this.picture.uniforms;
    gl.viewport(left, bottom, width, height);
    gl.useProgram(this.picture.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform2f(u.uOff, (CAST.x * unit) / width, (CAST.y * unit) / height);
    gl.uniform3f(u.uCast, Math.log2(Math.max(1, CAST.blur * unit)), CAST.dark * cast, there);
    gl.uniform3f(u.uAir, air, foot, foot + height / unit);
    gl.uniform3f(u.uFog, ...fog);
    gl.uniform3f(u.uLow, ...low);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.viewport(0, 0, w, h);
    if (clip) gl.disable(gl.SCISSOR_TEST);
  }

  /** What this frame has in common. */
  get now(): Readonly<Frame> {
    return this.frame;
  }

  /** Draws moving things in among the painted layers: lit as they are, with `air` between them and you, and kept to one part of the world. */
  alive(shapes: ShapeBatch, air: number, clip: NonNullable<LayerPlacement["clip"]>): void {
    const { view, mood, lights, time } = this.frame;
    if (this.clipTo(clip)) shapes.flush(view, ((view[3] as number) * 2) / (this.scene as Target).height, mood, lights, time, air);
    this.gl.disable(this.gl.SCISSOR_TEST);
    shapes.begin();
  }
  /**
   * The same, for what is near enough to see how it was made: it has a nap to it, goes dark where it turns away,
   * and keeps the light off what is behind. `from` is the height of something it goes along with, so that the nap stays on it.
   */
  handled(shapes: ShapeBatch, air: number, clip: NonNullable<LayerPlacement["clip"]>, from: number): void {
    const { gl } = this;
    const { mood, view } = this.frame;
    if (!this.clipTo(clip)) return shapes.begin();
    const { framebuffer, height, texture, width } = this.apart as Target;
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    this.clipTo(clip);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.alive(shapes, air, clip);
    this.resume();
    this.clipTo(clip);
    const u = this.handmade.uniforms;
    gl.useProgram(this.handmade.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const unit = height / ((view[3] as number) * 2);
    gl.uniform3f(u.uPx, unit, 1 / width, 1 / height);
    gl.uniform2f(u.uFrom, (view[0] as number) - (view[2] as number), (view[1] as number) - (view[3] as number) - from);
    gl.uniform3f(u.uSky, ...mood.ambient);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Keeps what is drawn next to one part of the world. Returns false if none of that is in the window. */
  private clipTo([left, right, bottom, top]: NonNullable<LayerPlacement["clip"]>): boolean {
    const { gl } = this;
    const { width, height } = this.scene as Target;
    const [cx, cy, hw, hh] = this.frame.view as unknown as [number, number, number, number];
    const px = (x: number): number => clamp(Math.round(((x - cx) / hw + 1) * 0.5 * width), 0, width);
    const py = (y: number): number => clamp(Math.round(((y - cy) / hh + 1) * 0.5 * height), 0, height);
    const [x0, x1, y0, y1] = [px(left), px(right), py(bottom), py(top)];
    if (x1 <= x0 || y1 <= y0) return false;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, y0, x1 - x0, y1 - y0);
    return true;
  }

  /** Covers `dst`, or the window, with one picture put through a shader. `set` hands the shader the rest of what it needs. */
  private pass<U extends string>(p: Program<U>, src: Target, dst: Target | null, w: number, h: number, set: (u: Program<U>["uniforms"]) => void): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.framebuffer : null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(p.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.texture);
    set(p.uniforms);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Blooms and grades it on to the window. `drain` is how much of the colour has gone, and `closed` how far in the corners have come. */
  finish(w: number, h: number, drain: number, closed: number): void {
    const gl = this.gl;
    const { mood: m, time } = this.frame;
    const scene = this.scene as Target;
    gl.disable(gl.BLEND);
    let src = scene;
    this.chain.forEach((t, i) => {
      this.pass(this.down, src, t, t.width, t.height, (u) => {
        gl.uniform2f(u.uTexel, 1 / src.width, 1 / src.height);
        gl.uniform1f(u.uThr, i === 0 ? 0.62 : 0);
      });
      src = t;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.chain.length - 1; i > 0; i--) {
      const from = this.chain[i] as Target;
      const to = this.chain[i - 1] as Target;
      this.pass(this.up, from, to, to.width, to.height, (u) => {
        gl.uniform2f(u.uTexel, 1 / from.width, 1 / from.height);
        gl.uniform1f(u.uK, 0.82);
      });
    }
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, (this.chain[0] as Target).texture);
    this.pass(this.grade, scene, null, w, h, (u) => {
      gl.uniform4f(u.uPost, 0.34, m.exposure, drain, closed);
      const [r, g, b] = m.ambient;
      const k = 0.24 / (r * 0.3 + g * 0.6 + b * 0.1);
      gl.uniform3f(u.uShade, 0.18 + r * k, 0.18 + g * k, 0.18 + b * k);
      gl.uniform1f(u.uTime, time % 10);
      gl.uniform2f(u.uRes, w, h);
    });
  }
}
