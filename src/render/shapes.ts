/**
 * Everything that is alive or moving is drawn as instanced signed-distance
 * capsules in a single painter's-order draw call: legs, body, larva, line,
 * sparks and glows. The bodies are shaded as if round, so they take light from
 * the shaft and from the fight.
 */
import type { GL, Program } from "./gl.ts";
import { program } from "./gl.ts";

const FLOATS = 16;
const MAX = 6000;

export type Rgb = readonly [number, number, number];

const VS = `
layout(location=0) in vec2 corner;
layout(location=1) in vec4 seg;
layout(location=2) in vec4 dim;
layout(location=3) in vec4 tint;
layout(location=4) in vec4 par;
uniform vec4 uView; // centre xy, half extents
out vec2 vP;
flat out vec4 vSeg; flat out vec4 vDim; flat out vec4 vTint; flat out vec4 vPar;
void main(){
  vec2 a = seg.xy, b = seg.zw;
  vec2 d = b - a; float l = length(d);
  vec2 u = l > 1e-4 ? d / l : vec2(1.0, 0.0);
  float pad = max(dim.x, dim.y) * (dim.w > 0.5 && dim.w < 1.5 ? 2.6 : 1.0) + 0.12;
  if (dim.w > 2.5 && dim.w < 3.5) pad = dim.x + dim.y * 3.0 + 0.1;
  vec2 c = mix(a, b, corner.x * 0.5 + 0.5) + u * corner.x * pad + vec2(-u.y, u.x) * corner.y * pad;
  if (dim.w > 6.5) // a wing: root, one axis to seg.zw, the other in dim.xy
    c = a + d * (corner.x * 0.65 + 0.5) + dim.xy * corner.y * 1.15;
  vP = c; vSeg = seg; vDim = dim; vTint = tint; vPar = par;
  gl_Position = vec4((c - uView.xy) / uView.zw, 0.0, 1.0);
}`;

const FS = `
in vec2 vP;
flat in vec4 vSeg; flat in vec4 vDim; flat in vec4 vTint; flat in vec4 vPar;
uniform float uPx;       // world units per pixel
uniform vec3 uSky;       // light from above
uniform vec3 uAmb;
uniform vec4 uLight[4];  // xy, radius, strength
uniform vec3 uLightC[4];
uniform float uTime;
out vec4 o;

float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

vec3 lit(vec3 alb, vec3 n, vec2 p, float rim, float gloss){
  vec3 c = alb * uAmb * (0.6 + 0.4 * n.y);
  vec3 l = normalize(vec3(0.12, 0.86, 0.36));
  float ndl = dot(n, l);
  c += alb * uSky * max(0.0, ndl * 0.85 + 0.15);
  float edge = pow(1.0 - n.z, 2.4);
  c += uSky * rim * edge * smoothstep(-0.35, 0.9, n.y + 0.25 * abs(n.x));
  c += uSky * gloss * pow(max(0.0, dot(normalize(l + vec3(0.0, 0.0, 1.0)), n)), 42.0);
  for (int i = 0; i < 4; i++) {
    vec3 d = vec3(uLight[i].xy - p, 2.2);
    float r2 = dot(d, d);
    float att = uLight[i].w / (1.0 + r2 / (uLight[i].z * uLight[i].z));
    att *= att / (0.6 + att) * 1.6;
    vec3 ld = d / sqrt(r2);
    float k = max(0.0, dot(n, ld));
    c += uLightC[i] * att * (alb * k + rim * edge * max(0.0, dot(n.xy, ld.xy)) * 0.9 + gloss * pow(k, 24.0) * 0.5);
  }
  return c;
}

float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
// A splat: a heavy middle, arms thrown out all round it, and runs that lengthen as it ages.
// +x is into the shaft.
float arm(vec2 p, vec2 a, vec2 b, float r0, float r1){
  vec2 d = b - a;
  float h = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0);
  return length(p - a - d * h) - mix(r0, r1, sqrt(h));
}
float goo(vec2 p, float seed, float age, float grow){
  p.x += 0.22;
  float d = length(p * vec2(1.12, 0.82)) - 0.6 * grow;
  for (int i = 0; i < 9; i++) {
    float f = float(i), u = hash(vec2(seed, f)), v = hash(vec2(seed, f + 40.0));
    float an = (f + 0.7 * u) * 0.698;
    vec2 e = vec2(cos(an) * 0.85, sin(an) * 1.25) * mix(0.62, 1.3, v) * grow;
    d = smin(d, arm(p, e * 0.25, e, 0.3, 0.05), 0.3);
    d = smin(d, length(p - e) - mix(0.05, 0.15, u) * grow, 0.12);
    if (e.y < 0.25 && v > 0.3) { // it runs
      float len = (0.25 + 1.1 * u) * min(1.0, age * 0.4 + 0.1) * grow;
      d = smin(d, arm(p, e, e - vec2(0.0, len), 0.07, 0.03), 0.1);
      d = smin(d, length(p - e + vec2(0.0, len)) - 0.075 * grow, 0.08);
    }
  }
  return d;
}

// A silk moth's wing, root at the origin, reaching along +x. Gives cover, and paints c.
float wing(vec2 q, float hind, float wet, float seed, float px, vec3 tint, out vec3 alb, out vec2 tilt){
  float r = length(q), th = atan(q.y, q.x);
  // The costa bows outward; the hem runs from the hooked tip back to the body.
  float lead = hind > 0.5 ? 0.16 + 0.3 * r : 1.18 - 0.52 * r - 0.1 * r * r;
  float trail = hind > 0.5 ? -1.5 + 0.12 * r : -0.2 - 0.12 * r;
  float t = (lead - th) / (lead - trail);
  float tt = clamp(t, 0.0, 1.0);
  float R = hind > 0.5
    ? 0.74 + 0.1 * sin(tt * 3.0) - 0.16 * tt * tt
    : 1.04 - 0.24 * smoothstep(0.02, 0.36, tt) + 0.05 * sin(tt * 5.0) - 0.2 * tt * tt;
  float n = hind > 0.5 ? 7.0 : 8.0;
  float cell = tt * n;
  R *= 1.0 - 0.035 * abs(cos(cell * 3.14159)) ;
  R *= 1.0 - wet * 0.16 * (sin(tt * 23.0 + seed) + sin(tt * 41.0));
  float edge = min(R - r, min(t, 1.0 - t) * (lead - trail) * max(r, 0.05));
  float u = r / R;
  float fold = sin(cell * 6.28318);
  // Cloth, darker toward the hem, with a watermark of a band and a pale fringe.
  float wave = 0.018 * sin(cell * 6.28318) + 0.012 * sin(tt * 9.0);
  alb = mix(tint, tint * vec3(0.9, 0.74, 0.56), smoothstep(0.25, 0.95, u) * 0.7);
  float band = exp(-pow((u - 0.7 + wave) / 0.022, 2.0)) * 0.75 + exp(-pow((u - 0.775 + wave) / 0.011, 2.0)) * 0.5 + exp(-pow((u - 0.36 - wave) / 0.02, 2.0)) * 0.45;
  alb = mix(alb, vec3(0.17, 0.1, 0.065), band * 0.75);
  float veins = 1.0 - smoothstep(0.0, 1.6 * px + 0.006, abs(fract(cell) - 0.5) * (lead - trail) / n * r);
  float fork = 1.0 - smoothstep(0.0, 1.4 * px + 0.004, abs(abs(fract(cell + 0.5) - 0.5) - (u - 0.55) * 0.5) * (lead - trail) / n * r);
  alb = mix(alb, vec3(0.2, 0.13, 0.085), max(veins * 0.55, fork * step(0.55, u) * 0.4) * smoothstep(0.08, 0.3, u));
  alb = mix(alb, vec3(0.18, 0.11, 0.07), smoothstep(0.075, 0.04, R - r) * 0.7);
  alb = mix(alb, vec3(0.72, 0.64, 0.54), smoothstep(0.036, 0.02, R - r));
  if (hind < 0.5) { // one small moon
    float m = length((q - vec2(0.44, 0.24)) * vec2(1.0, 1.35));
    alb = mix(alb, vec3(0.2, 0.11, 0.07), smoothstep(0.062, 0.05, m));
    alb = mix(alb, vec3(0.98, 0.9, 0.76), smoothstep(0.034, 0.026, length((q - vec2(0.452, 0.246)) * vec2(1.0, 1.35))));
  }
  // Fur creeps out along the wing from the shoulder.
  float hair = hash(vec2(floor(th * 46.0), 7.0));
  alb = mix(alb, tint * 1.2, smoothstep(0.3 + 0.16 * hair, 0.1, u));
  alb *= 0.94 + 0.12 * hash(floor(q * 90.0));
  tilt = vec2(-q.y, q.x) / max(r, 0.05) * fold * (0.13 + 0.55 * wet);
  return clamp(edge / px + 0.5, 0.0, 1.0);
}

void main(){
  vec2 a = vSeg.xy, b = vSeg.zw, p = vP;
  vec2 ba = b - a; float bb = max(dot(ba, ba), 1e-6);
  float h = clamp(dot(p - a, ba) / bb, 0.0, 1.0);
  vec2 q = p - a - ba * h;
  float r = mix(vDim.x, vDim.y, h);
  float d = length(q);
  int type = int(vDim.w + 0.5);

  if (type == 0) { // rounded, lit body
    float cov = clamp((r - d) / uPx + 0.5, 0.0, 1.0);
    if (cov <= 0.0) discard;
    vec2 nn = q / max(r, 1e-4);
    if (vPar.w > 0.5) { // part of a chain: shade as an unbroken tube
      vec2 t = vec2(-ba.y, ba.x) / sqrt(bb);
      nn = t * clamp(dot(p - a, t) / max(r, 1e-4), -1.0, 1.0);
    }
    nn *= min(1.0, 0.995 / max(length(nn), 1e-4));
    vec3 n = vec3(nn, sqrt(max(0.0, 1.0 - dot(nn, nn))));
    vec3 c = lit(vTint.rgb, n, p, vPar.x, vPar.y) + vTint.rgb * vPar.z;
    float al = cov * vTint.a;
    o = vec4(c * al, al);
  } else if (type == 1) { // additive glow
    float x = d / max(r, 1e-4);
    float g = exp(-x * x * 2.2) - 0.0005;
    o = vec4(vTint.rgb * max(0.0, g) * vTint.a, 0.0);
  } else if (type == 2) { // crisp line
    float w = max(r, uPx * 0.5);
    float cov = clamp((w - d) / uPx + 0.5, 0.0, 1.0) * min(1.0, r / (uPx * 0.5));
    float al = cov * vTint.a * mix(1.0, vPar.y, h);
    o = vec4(vTint.rgb * al, al * (1.0 - vPar.x));
  } else if (type == 3) { // ring
    float e = abs(length(p - a) - vDim.x);
    float g = exp(-pow(e / max(vDim.y, uPx), 2.0));
    o = vec4(vTint.rgb * g * vTint.a, 0.0);
  } else if (type == 4) { // soft shadow
    float x = d / max(r, 1e-4);
    float al = clamp(exp(-x * x * 2.4) * vTint.a, 0.0, 1.0);
    o = vec4(vTint.rgb * al, al);
  } else if (type == 6) { // slime
    vec2 g = vec2((p.x - a.x) * vPar.x, p.y - a.y);
    float dd = goo(g, vPar.y, vPar.z, vPar.w);
    float cov = clamp(-dd / uPx + 0.5, 0.0, 1.0);
    if (cov <= 0.0) discard;
    vec2 e = vec2(0.03, 0.0);
    vec2 gr = vec2(goo(g + e, vPar.y, vPar.z, vPar.w) - dd, goo(g + e.yx, vPar.y, vPar.z, vPar.w) - dd) / e.x;
    gr /= max(1.0, length(gr));
    float deep = smoothstep(0.0, 1.0, clamp(-dd / 0.26, 0.0, 1.0));
    float t = 1.0 - deep;
    vec3 n = normalize(vec3(gr.x * vPar.x * t, gr.y * t, sqrt(max(0.04, 1.0 - t * t))));
    vec3 c = lit(vTint.rgb * mix(0.6, 0.34, deep), n, p, 0.8, 1.7);
    float al = cov * mix(0.8, 0.9, deep);
    o = vec4(c * al, al);
  } else if (type == 7) {
    vec2 X = ba, Y = vDim.xy;
    float det = X.x * Y.y - X.y * Y.x;
    det = abs(det) < 1e-4 ? 1e-4 : det;
    vec2 w = vec2((p.x - a.x) * Y.y - (p.y - a.y) * Y.x, X.x * (p.y - a.y) - X.y * (p.x - a.x)) / det;
    w.y += vPar.z * w.x * abs(w.x); // it bends against the air
    vec3 alb; vec2 tilt;
    float cov = wing(w, vPar.x, vPar.y, vPar.w, uPx / max(0.05, sqrt(abs(det))), vTint.rgb, alb, tilt);
    if (cov <= 0.0) discard;
    vec2 nn = tilt.x * normalize(X) + tilt.y * normalize(Y);
    vec3 n = normalize(vec3(nn, 0.9));
    // Light from above comes through as well as off it.
    vec3 c = lit(alb, n, p, 0.0, 0.25 * vPar.y) + alb * uSky * 0.2;
    float al = cov * vTint.a;
    o = vec4(c * al, al);
  } else { // the spool: a wound spindle of silk
    float len = sqrt(bb);
    vec2 ax = ba / len, no = vec2(-ax.y, ax.x);
    float u = dot(p - a, ax) / len;      // 0 at the waist, 1 at the tip
    float v = dot(p - a, no);
    float prof = pow(clamp(u, 0.0, 1.0), 0.66) * pow(clamp(1.0 - u, 0.0, 1.0), 0.60) * 1.90;
    float rr = vDim.x * prof;
    float cov = clamp((rr - abs(v)) / uPx + 0.5, 0.0, 1.0) * step(0.0, u) * step(u, 1.0);
    if (cov <= 0.0) discard;
    float s = clamp(v / max(rr, 1e-3), -1.0, 1.0);
    float ang = asin(s);
    float spin = vPar.x, gold = vPar.y, wear = vPar.z, tens = vPar.w;
    // Two crossed helices of thread, thinning as she loses it.
    float k = 21.0, th = ang + spin; // it turns about its own length
    float p1 = u * k + th * 1.15, p2 = u * k * 0.86 - th * 1.3;
    float w1 = sin(p1 * 6.2831), w2 = sin(p2 * 6.2831);
    // Broad passes laid over one another, as on a real bobbin.
    float over = smoothstep(-0.25, 0.25, sin((u * 2.6 + th * 0.22) * 6.2831));
    float wind = mix(w1, w2, over);
    float seam = 1.0 - 0.45 * exp(-pow(sin((u * 2.6 + th * 0.22) * 6.2831) * 3.2, 2.0));
    float soft = smoothstep(0.0, 0.9, abs(s));
    float fine = mix(smoothstep(-0.9, 1.0, wind), 0.62, soft * 0.5) * seam;
    float wound = smoothstep(0.13, 0.17, u + 0.02 * sin(th * 9.0)) * smoothstep(0.9, 0.86, u + 0.02 * sin(th * 7.0));
    float lay = u * 5.0 + 0.3 * sin(th + 0.6) + 0.1 * sin(th * 3.0);
    float cell = floor(lay), into = fract(lay);
    float keep0 = smoothstep(wear - 0.03, wear + 0.03, hash(vec2(cell, 3.0)));
    float keep1 = smoothstep(wear - 0.03, wear + 0.03, hash(vec2(cell + 1.0, 3.0)));
    float fray = into + 0.055 * wind;
    wound *= mix(keep0, keep1, smoothstep(0.90, 0.96, fray));
    vec3 n3 = vec3(no * s + ax * (u - 0.5) * 0.35, 0.0);
    n3 += vec3(ax * cos(mix(p1, p2, step(0.5, over)) * 6.2831) * 0.16 * wound, 0.0);
    n3.z = sqrt(max(0.02, 1.0 - min(0.98, dot(n3.xy, n3.xy))));
    n3 = normalize(n3);
    vec3 silk = mix(vec3(0.17, 0.145, 0.135), vTint.rgb * 0.92, fine);
    silk *= 1.0 - 0.42 * smoothstep(0.35, 0.95, sin(th * 2.0 + u * 2.2)); // uneven, so you can see it turn
    vec3 alb = mix(vec3(0.018, 0.016, 0.024), silk, wound);
    vec3 c = lit(alb, n3, p, mix(0.9, 0.35, wound), mix(0.5, 0.05, wound));
    // Light held inside the winding.
    float core = pow(max(0.0, cos(ang)), 1.6) * wound;
    c += mix(vec3(0.9, 0.8, 0.66) * 0.05, vec3(1.0, 0.56, 0.16) * 0.9, gold) * core * (0.45 + 0.75 * (1.0 - fine)) ;
    c += vec3(1.0, 0.72, 0.36) * tens * core * fine * 0.12;
    o = vec4(c * cov, cov);
  }
}`;

export interface Light {
  x: number;
  y: number;
  r: number;
  k: number;
  c: Rgb;
}

export class Shapes {
  private data = new Float32Array(FLOATS * MAX);
  private n = 0;
  /** Added to the height of everything drawn from here on. */
  dy = 0;
  private vao: WebGLVertexArrayObject;
  private buf: WebGLBuffer;
  private prog: Program;
  private gl: GL;
  constructor(gl: GL) {
    this.gl = gl;
    this.prog = program(gl, VS, FS);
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
    d[i++] = ax; d[i++] = ay + this.dy; d[i++] = bx; d[i++] = by + this.dy;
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

  flush(view: Float32Array, px: number, sky: Rgb, amb: Rgb, lights: readonly Light[], time: number): void {
    if (this.n === 0) return;
    const gl = this.gl;
    const u = this.prog.u;
    gl.useProgram(this.prog.handle);
    gl.uniform4fv(u.uView as WebGLUniformLocation, view);
    gl.uniform1f(u.uPx as WebGLUniformLocation, px);
    gl.uniform3f(u.uSky as WebGLUniformLocation, sky[0], sky[1], sky[2]);
    gl.uniform3f(u.uAmb as WebGLUniformLocation, amb[0], amb[1], amb[2]);
    if (u.uTime) gl.uniform1f(u.uTime, time);
    const L = new Float32Array(16);
    const C = new Float32Array(12);
    for (let i = 0; i < 4; i++) {
      const l = lights[i];
      if (!l) {
        L[i * 4 + 2] = 1;
        continue;
      }
      L.set([l.x, l.y, l.r, l.k], i * 4);
      C.set(l.c, i * 3);
    }
    gl.uniform4fv(u.uLight as WebGLUniformLocation, L);
    gl.uniform3fv(u.uLightC as WebGLUniformLocation, C);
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
