/** Lights the painted relief layers and grades the finished frame. */
import type { GL, Program, Target } from "./gl.ts";
import { dispose, program, reliefTexture, target } from "./gl.ts";
import type { Job, Relief } from "../hotel/painter.ts";
import type { Light, Rgb } from "./shapes.ts";

const QUAD = `
layout(location=0) in vec2 c; out vec2 uv;
void main(){ uv = c * 0.5 + 0.5; gl_Position = vec4(c, 0.0, 1.0); }`;

const WALL = `
in vec2 uv; out vec4 o;
uniform sampler2D uTex;
uniform vec4 uView;
uniform vec4 uTile;     // width, height, x of left edge, scroll
uniform float uMirror;
uniform float uBump;
uniform vec3 uMoon; uniform vec3 uAmb; uniform vec3 uFog; uniform vec3 uWarm;
uniform vec4 uMix;      // fog amount, light scale, lamp scale, alpha
uniform vec4 uLight[4]; uniform vec3 uLightC[4];
uniform vec4 uDanger;   // x, half width, strength, top y
uniform float uTime; uniform float uRays;
uniform vec2 uTexel;
uniform float uSway;    // how far what hangs in the middle of the shaft swings
void main(){
  vec2 p = uView.xy + (uv * 2.0 - 1.0) * uView.zw;
  float loose = max(0.0, 1.0 - p.x * p.x / 66.0);
  float swing = sin(p.y * 0.21 + uTime * 0.9) + 0.5 * sin(p.y * 0.47 - uTime * 1.7 + p.x * 0.3);
  float x = (p.x + uSway * loose * swing - uTile.z) * uMirror;
  vec2 t = vec2(x / uTile.x, (p.y + uTile.w) / uTile.y);
  float side = step(0.0, t.x) * step(t.x, 1.0);
  vec4 s = texture(uTex, t);
  float a = s.a * side * uMix.w;
  if (a < 0.004) discard;
  vec2 e = uTexel * 1.25;
  float hx = texture(uTex, t + vec2(e.x, 0.0)).r - texture(uTex, t - vec2(e.x, 0.0)).r;
  float hy = texture(uTex, t + vec2(0.0, e.y)).r - texture(uTex, t - vec2(0.0, e.y)).r;
  vec3 n = normalize(vec3(-hx * uMirror * uBump, -hy * uBump, 1.0));
  float alb = s.g * s.g;

  float high = smoothstep(-19.0, 17.0, p.y);
  float fall = 0.10 + 0.90 * high * high;
  // Shafts of light coming down past whatever is above.
  vec2 src = vec2(4.0, 30.0);
  float ang = (p.x - src.x) / (src.y - p.y + 4.0);
  float ray = 0.5 + 0.5 * sin(ang * 31.0 + 1.3 + sin(uTime * 0.11) * 0.8);
  ray *= 0.55 + 0.45 * sin(ang * 13.0 - uTime * 0.05 + 0.4);
  ray = pow(clamp(ray, 0.0, 1.0), 1.7) * exp(-pow(ang * 1.9, 2.0));

  vec3 L = normalize(vec3(0.16, 0.80, 0.58));
  float ndl = max(0.0, dot(n, L));
  vec3 c = alb * uAmb;
  c += alb * uMoon * fall * uMix.y * (ndl * 1.05 + pow(max(0.0, n.y), 1.6) * 1.1) * (0.62 + ray * uRays * 1.2);
  for (int i = 0; i < 4; i++) {
    vec3 d = vec3(uLight[i].xy - p, 3.0);
    float r2 = dot(d, d);
    float att = uLight[i].w / (1.0 + r2 / (uLight[i].z * uLight[i].z));
    att *= att / (0.55 + att);
    c += alb * uLightC[i] * att * max(0.0, dot(n, d / sqrt(r2))) * 1.6;
  }
  // Her shadow of intent: the stone under her goes red before she falls.
  float dx = abs(p.x - uDanger.x) / max(uDanger.y, 0.01);
  float col = exp(-pow(dx * 1.04, 3.4)) * smoothstep(uDanger.w + 1.0, uDanger.w - 5.0, p.y) * uDanger.z;
  c += (alb * 1.5 + 0.012) * vec3(1.0, 0.115, 0.045) * col * (0.55 + ndl * 1.2);
  c += s.b * s.b * uWarm * uMix.z;
  c = mix(c, uFog * (0.16 + 0.95 * high * high + ray * uRays * 0.85 * high), uMix.x);
  o = vec4(c * a, a);
}`;

const DOWN = `
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThr;
void main(){
  vec3 c = texture(uTex, uv).rgb * 4.0;
  c += texture(uTex, uv + uTexel * vec2(1, 1)).rgb + texture(uTex, uv + uTexel * vec2(-1, 1)).rgb;
  c += texture(uTex, uv + uTexel * vec2(1, -1)).rgb + texture(uTex, uv + uTexel * vec2(-1, -1)).rgb;
  c /= 8.0;
  if (uThr > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uThr, uThr * 2.2, l); c = min(c, vec3(6.0)); }
  o = vec4(c, 1.0);
}`;
const UP = `
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uK;
void main(){
  vec2 t = uTexel; vec3 c = vec3(0.0);
  c += texture(uTex, uv + t * vec2(-2, 0)).rgb + texture(uTex, uv + t * vec2(2, 0)).rgb;
  c += texture(uTex, uv + t * vec2(0, -2)).rgb + texture(uTex, uv + t * vec2(0, 2)).rgb;
  c += 2.0 * (texture(uTex, uv + t * vec2(-1, 1)).rgb + texture(uTex, uv + t * vec2(1, 1)).rgb);
  c += 2.0 * (texture(uTex, uv + t * vec2(-1, -1)).rgb + texture(uTex, uv + t * vec2(1, -1)).rgb);
  o = vec4(c / 12.0 * uK, 1.0);
}`;
const GRADE = `
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform sampler2D uBloom;
uniform vec3 uPost; // bloom, exposure, drain
uniform float uTime; uniform vec2 uRes;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec3 c = texture(uTex, uv).rgb + texture(uBloom, uv).rgb * uPost.x;
  vec2 v = (uv - 0.5) * vec2(min(1.0, uRes.x / uRes.y * 1.25), 1.0);
  float vig = 1.0 - smoothstep(0.30, 0.95, length(v) * 1.28);
  c *= mix(0.42, 1.0, vig);
  c *= uPost.y;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  float l = dot(c, vec3(0.3, 0.6, 0.1));
  c = mix(c, vec3(l) * vec3(0.86, 0.94, 1.08), uPost.z);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  c += (hash(uv * uRes + fract(uTime) * 91.7) - 0.5) * 0.022;
  o = vec4(c, 1.0);
}`;

export interface Mood {
  moon: Rgb;
  amb: Rgb;
  fog: Rgb;
  warm: Rgb;
  lamps: number;
  rays: number;
  exposure: number;
}

export interface LayerOpts {
  left: number;
  scroll: number;
  mirror?: boolean;
  bump: number;
  fog: number;
  light: number;
  lamps: number;
  alpha?: number;
  sway?: number;
  /** The only part of the world it may be drawn in: x from, x to, y from, y to. */
  clip?: readonly [number, number, number, number];
}

export interface Danger {
  x: number;
  half: number;
  k: number;
  top: number;
}

export interface Layer {
  tex: WebGLTexture;
  /** Size in texels and in world units. */
  w: number;
  h: number;
  uw: number;
  uh: number;
}

export class Stage {
  private gl: GL;
  private wall: Program;
  private down: Program;
  private up: Program;
  private grade: Program;
  private quad: WebGLVertexArrayObject;
  private scene: Target | null = null;
  private chain: Target[] = [];
  private hdr: boolean;

  constructor(gl: GL) {
    this.gl = gl;
    this.hdr = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    this.wall = program(gl, QUAD, WALL);
    this.down = program(gl, QUAD, DOWN);
    this.up = program(gl, QUAD, UP);
    this.grade = program(gl, QUAD, GRADE);
    this.quad = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  /** Sends a painted layer to the card, a band at a time. */
  *layer(r: Relief): Job<Layer> {
    const tex = yield* reliefTexture(this.gl, r.data, r.w, r.h);
    return { tex, w: r.w, h: r.h, uw: r.uw, uh: r.uh };
  }
  drop(l: Layer): void {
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

  begin(clear: Rgb): void {
    const gl = this.gl;
    const s = this.scene as Target;
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo);
    gl.viewport(0, 0, s.w, s.h);
    gl.clearColor(clear[0], clear[1], clear[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  draw(layer: Layer, view: Float32Array, m: Mood, o: LayerOpts, lights: readonly Light[], danger: Danger, time: number): void {
    const gl = this.gl;
    if (o.clip) {
      const s = this.scene as Target;
      const [cx, cy, hw, hh] = view as unknown as [number, number, number, number];
      const px = (x: number): number => Math.max(0, Math.min(s.w, Math.round(((x - cx) / hw + 1) * 0.5 * s.w)));
      const py = (y: number): number => Math.max(0, Math.min(s.h, Math.round(((y - cy) / hh + 1) * 0.5 * s.h)));
      const [x0, x1, y0, y1] = [px(o.clip[0]), px(o.clip[1]), py(o.clip[2]), py(o.clip[3])];
      if (x1 <= x0 || y1 <= y0) return;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, y0, x1 - x0, y1 - y0);
    }
    const u = this.wall.u as Record<string, WebGLUniformLocation>;
    gl.useProgram(this.wall.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, layer.tex);
    gl.uniform1i(u.uTex as WebGLUniformLocation, 0);
    gl.uniform4fv(u.uView as WebGLUniformLocation, view);
    gl.uniform4f(u.uTile as WebGLUniformLocation, layer.uw, layer.uh, o.left, o.scroll % layer.uh);
    gl.uniform1f(u.uMirror as WebGLUniformLocation, o.mirror ? -1 : 1);
    gl.uniform1f(u.uBump as WebGLUniformLocation, o.bump);
    gl.uniform2f(u.uTexel as WebGLUniformLocation, 1 / layer.w, 1 / layer.h);
    gl.uniform3f(u.uMoon as WebGLUniformLocation, ...m.moon);
    gl.uniform3f(u.uAmb as WebGLUniformLocation, ...m.amb);
    gl.uniform3f(u.uFog as WebGLUniformLocation, ...m.fog);
    gl.uniform3f(u.uWarm as WebGLUniformLocation, ...m.warm);
    gl.uniform4f(u.uMix as WebGLUniformLocation, o.fog, o.light, o.lamps * m.lamps, o.alpha ?? 1);
    gl.uniform4f(u.uDanger as WebGLUniformLocation, danger.x, danger.half, danger.k, danger.top);
    gl.uniform1f(u.uTime as WebGLUniformLocation, time);
    gl.uniform1f(u.uRays as WebGLUniformLocation, m.rays);
    gl.uniform1f(u.uSway as WebGLUniformLocation, o.sway ?? 0);
    const L = new Float32Array(16);
    const C = new Float32Array(12);
    for (let i = 0; i < 4; i++) {
      const l = lights[i];
      if (l) {
        L.set([l.x, l.y, l.r, l.k], i * 4);
        C.set(l.c, i * 3);
      } else L[i * 4 + 2] = 1;
    }
    gl.uniform4fv(u.uLight as WebGLUniformLocation, L);
    gl.uniform3fv(u.uLightC as WebGLUniformLocation, C);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (o.clip) gl.disable(gl.SCISSOR_TEST);
  }

  private pass(p: Program, src: Target, dst: Target | null, w: number, h: number, set: (u: Record<string, WebGLUniformLocation>) => void): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fbo : null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(p.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(p.u.uTex as WebGLUniformLocation, 0);
    if (p.u.uTexel) gl.uniform2f(p.u.uTexel, 1 / src.w, 1 / src.h);
    set(p.u);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  finish(w: number, h: number, m: Mood, drain: number, time: number): void {
    const gl = this.gl;
    const scene = this.scene as Target;
    gl.disable(gl.BLEND);
    let src = scene;
    this.chain.forEach((t, i) => {
      this.pass(this.down, src, t, t.w, t.h, (u) => gl.uniform1f(u.uThr as WebGLUniformLocation, i === 0 ? 0.62 : 0));
      src = t;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.chain.length - 1; i > 0; i--) {
      const from = this.chain[i] as Target;
      const to = this.chain[i - 1] as Target;
      this.pass(this.up, from, to, to.w, to.h, (u) => gl.uniform1f(u.uK as WebGLUniformLocation, 0.82));
    }
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, (this.chain[0] as Target).tex);
    this.pass(this.grade, scene, null, w, h, (u) => {
      gl.uniform1i(u.uBloom as WebGLUniformLocation, 1);
      gl.uniform3f(u.uPost as WebGLUniformLocation, 0.34, m.exposure, drain);
      gl.uniform1f(u.uTime as WebGLUniformLocation, time % 10);
      gl.uniform2f(u.uRes as WebGLUniformLocation, w, h);
    });
  }
}
