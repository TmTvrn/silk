/** Lights the painted relief layers and grades the finished frame. */
import type { Job } from "../../shared/job.ts";
import type { GL, Program, Target } from "./gl.ts";
import { dispose, program, reliefTexture, target } from "./gl.ts";
import type { Light } from "./lights.ts";
import { sendLights } from "./lights.ts";
import type { Mood } from "./mood.ts";
import type { Relief } from "./relief.ts";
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
  /** Out of reach of any light but the moon and the lamps. */
  unlit?: boolean;
  /** The only part of the world it may be drawn in: x from, x to, y from, y to. */
  clip?: readonly [number, number, number, number];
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
}

export interface Layer {
  tex: WebGLTexture;
  /** Size in texels and in world units. */
  cols: number;
  rows: number;
  width: number;
  height: number;
}

export class Compositor {
  private gl: GL;
  private wall: Program;
  private down: Program;
  private up: Program;
  private grade: Program;
  private quad: WebGLVertexArrayObject;
  private scene: Target | null = null;
  private chain: Target[] = [];
  private hdr: boolean;
  private frame!: Frame;

  constructor(gl: GL) {
    this.gl = gl;
    this.hdr = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    this.wall = program(gl, SCREEN_VERTEX, WALL_FRAGMENT);
    this.down = program(gl, SCREEN_VERTEX, BLOOM_DOWN_FRAGMENT);
    this.up = program(gl, SCREEN_VERTEX, BLOOM_UP_FRAGMENT);
    this.grade = program(gl, SCREEN_VERTEX, GRADE_FRAGMENT);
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
    return { tex, cols: r.cols, rows: r.rows, width: r.width, height: r.height };
  }
  release(l: Layer): void {
    this.gl.deleteTexture(l.tex);
  }

  resize(w: number, h: number): void {
    const gl = this.gl;
    if (this.scene) dispose(gl, this.scene);
    for (const t of this.chain) dispose(gl, t);
    this.scene = target(gl, w, h, this.hdr);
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
  }

  draw(layer: Layer, o: LayerPlacement): void {
    const gl = this.gl;
    const { view, mood: m, lights, danger, time } = this.frame;
    if (o.clip) {
      const s = this.scene as Target;
      const [cx, cy, hw, hh] = view as unknown as [number, number, number, number];
      const px = (x: number): number => Math.max(0, Math.min(s.width, Math.round(((x - cx) / hw + 1) * 0.5 * s.width)));
      const py = (y: number): number => Math.max(0, Math.min(s.height, Math.round(((y - cy) / hh + 1) * 0.5 * s.height)));
      const [x0, x1, y0, y1] = [px(o.clip[0]), px(o.clip[1]), py(o.clip[2]), py(o.clip[3])];
      if (x1 <= x0 || y1 <= y0) return;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, y0, x1 - x0, y1 - y0);
    }
    const u = this.wall.uniforms as Record<string, WebGLUniformLocation>;
    gl.useProgram(this.wall.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, layer.tex);
    gl.uniform1i(u.uTex as WebGLUniformLocation, 0);
    gl.uniform4fv(u.uView as WebGLUniformLocation, view);
    gl.uniform4f(u.uTile as WebGLUniformLocation, layer.width, layer.height, o.left, o.scroll % layer.height);
    gl.uniform1f(u.uMirror as WebGLUniformLocation, o.mirror ? -1 : 1);
    gl.uniform1f(u.uBump as WebGLUniformLocation, o.bump);
    gl.uniform2f(u.uTexel as WebGLUniformLocation, 1 / layer.cols, 1 / layer.rows);
    gl.uniform3f(u.uMoon as WebGLUniformLocation, ...m.moon);
    gl.uniform3f(u.uAmb as WebGLUniformLocation, ...m.ambient);
    gl.uniform3f(u.uFog as WebGLUniformLocation, ...m.fog);
    gl.uniform3f(u.uWarm as WebGLUniformLocation, ...m.warm);
    gl.uniform4f(u.uMix as WebGLUniformLocation, o.fog, o.light, o.lamps * m.lamps, o.alpha ?? 1);
    gl.uniform4f(u.uDanger as WebGLUniformLocation, danger.x, danger.halfWidth, danger.strength, danger.top);
    gl.uniform1f(u.uTime as WebGLUniformLocation, time);
    gl.uniform1f(u.uRays as WebGLUniformLocation, m.rays);
    gl.uniform1f(u.uSway as WebGLUniformLocation, o.sway ?? 0);
    sendLights(gl, this.wall, o.unlit ? [] : lights);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (o.clip) gl.disable(gl.SCISSOR_TEST);
  }

  private pass(p: Program, src: Target, dst: Target | null, w: number, h: number, set: (u: Record<string, WebGLUniformLocation>) => void): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.framebuffer : null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(p.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.texture);
    gl.uniform1i(p.uniforms.uTex as WebGLUniformLocation, 0);
    if (p.uniforms.uTexel) gl.uniform2f(p.uniforms.uTexel, 1 / src.width, 1 / src.height);
    set(p.uniforms);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Blooms and grades it on to the window. `drain` is how much of the colour has gone. */
  finish(w: number, h: number, drain: number): void {
    const gl = this.gl;
    const { mood: m, time } = this.frame;
    const scene = this.scene as Target;
    gl.disable(gl.BLEND);
    let src = scene;
    this.chain.forEach((t, i) => {
      this.pass(this.down, src, t, t.width, t.height, (u) => gl.uniform1f(u.uThr as WebGLUniformLocation, i === 0 ? 0.62 : 0));
      src = t;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.chain.length - 1; i > 0; i--) {
      const from = this.chain[i] as Target;
      const to = this.chain[i - 1] as Target;
      this.pass(this.up, from, to, to.width, to.height, (u) => gl.uniform1f(u.uK as WebGLUniformLocation, 0.82));
    }
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, (this.chain[0] as Target).texture);
    this.pass(this.grade, scene, null, w, h, (u) => {
      gl.uniform1i(u.uBloom as WebGLUniformLocation, 1);
      gl.uniform3f(u.uPost as WebGLUniformLocation, 0.34, m.exposure, drain);
      gl.uniform1f(u.uTime as WebGLUniformLocation, time % 10);
      gl.uniform2f(u.uRes as WebGLUniformLocation, w, h);
    });
  }
}
