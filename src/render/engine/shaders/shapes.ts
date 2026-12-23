/** Every living or moving thing: one signed-distance shape to a quad, a dozen or so kinds of it, shaded as if round. */
export const SHAPE_VERTEX = `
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
  if (dim.w > 7.5 && dim.w < 8.5) pad += abs(par.z); // room for the hair
  vec2 c = mix(a, b, corner.x * 0.5 + 0.5) + u * corner.x * pad + vec2(-u.y, u.x) * corner.y * pad;
  if (dim.w > 6.5 && dim.w < 7.5) // a wing: root, one axis to seg.zw, the other in dim.xy
    c = a + d * (corner.x * 0.65 + 0.5) + dim.xy * corner.y * 1.15;
  if (dim.w > 13.5 && dim.w < 14.5) // a cut-out: its middle, and half of it each way
    c = a + d * corner.x * 1.1 + dim.xy * corner.y * 1.1;
  vP = c; vSeg = seg; vDim = dim; vTint = tint; vPar = par;
  gl_Position = vec4((c - uView.xy) / uView.zw, 0.0, 1.0);
}`;

export const SHAPE_FRAGMENT = `
in vec2 vP;
flat in vec4 vSeg; flat in vec4 vDim; flat in vec4 vTint; flat in vec4 vPar;
uniform float uPx;       // world units per pixel
uniform vec3 uSky;       // light from above
uniform vec3 uAmb;
uniform vec4 uLight[4];  // xy, radius, strength
uniform vec3 uLightC[4];
uniform float uTime;
uniform vec3 uFog; uniform vec3 uLow; // the air, high and low, as the walls have it
uniform float uFar;      // how much of that is in the way: none, for whatever is in the shaft with you
out vec4 o;

float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

vec3 lit(vec3 alb, vec3 n, vec2 p, float rim, float gloss){
  vec3 c = alb * uAmb * (0.6 + 0.4 * n.y);
  vec3 l = normalize(vec3(0.12, 0.86, 0.36));
  float ndl = dot(n, l);
  c += alb * uSky * max(0.0, ndl * 0.85 + 0.15);
  float edge = pow(1.0 - n.z, 2.4);
  c += uSky * rim * edge * smoothstep(-0.35, 0.9, n.y + 0.25 * abs(n.x));
  c += uLow * rim * edge * smoothstep(0.1, 1.0, -n.y) * 1.1; // what the floor below throws back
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

// Something cut out of card, tin or glass, one across: what is left of it is below nought. Paints lines on it, dark.
float cutout(vec2 q, int kind, out float mark){
  mark = 0.0;
  if (kind == 0) { // a star
    const vec2 k1 = vec2(0.809, -0.588);
    q.x = abs(q.x);
    q -= 2.0 * max(dot(k1, q), 0.0) * k1;
    q -= 2.0 * max(dot(vec2(-k1.x, k1.y), q), 0.0) * vec2(-k1.x, k1.y);
    q = vec2(abs(q.x), q.y - 1.0);
    vec2 e = vec2(0.27, 0.372) - vec2(0.0, 1.0);
    return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)) * sign(q.y * e.x - q.x * e.y);
  }
  if (kind == 1) return max(length(q) - 0.95, 0.76 - length(q - vec2(0.42, 0.18))); // a moon
  if (kind == 2) { // a leaf
    float w = 0.52 * (1.0 - q.x * q.x) * (1.0 - 0.35 * q.x);
    mark = max(smoothstep(0.07, 0.02, abs(q.y)), 0.6 * smoothstep(0.1, 0.03, abs(fract(q.x * 3.0 - abs(q.y) * 2.2) - 0.5) * 0.5));
    return abs(q.y) - w;
  }
  if (kind == 3) { // a cut drop
    mark = q.x * q.y > 0.0 ? 0.7 : q.y > 0.0 ? 0.0 : 0.3;
    return (abs(q.x) * 1.9 + abs(q.y) - 0.98) * 0.5;
  }
  if (kind == 5) { // a suitcase: straps, a seam where it opens, and a handle
    vec2 b = abs(q + vec2(0.0, 0.14)) - vec2(0.82, 0.5);
    float body = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.1;
    float strap = smoothstep(0.1, 0.06, abs(abs(q.x) - 0.52));
    float seam = smoothstep(0.05, 0.02, abs(q.y + 0.02));
    float corner = smoothstep(0.02, 0.06, abs(q.x) + abs(q.y + 0.14) * 1.2 - 1.28);
    mark = body > 0.0 ? 1.0 : max(max(strap * 1.5, seam), max(corner * 1.3, 0.8 * smoothstep(-0.09, -0.02, body)));
    vec2 g = vec2(abs(q.x), q.y - 0.5);
    float grip = max(abs(length(max(g - vec2(0.12, 0.12), 0.0)) - 0.16) - 0.05, -g.y);
    return min(body, grip);
  }
  // a key, bow up
  float k = abs(length(q - vec2(0.0, 0.6)) - 0.25) - 0.1;
  k = min(k, max(abs(q.x) - 0.09, abs(q.y + 0.3) - 0.66));
  return min(k, max(abs(q.x - 0.2) - 0.2, min(abs(q.y + 0.86), abs(q.y + 0.56)) - 0.08));
}
// Her shell: black lacquer, with a thin cold light along the edge the moon finds and a thin
// low one along the edge it does not, so that she never quite goes into the wall behind her.
vec4 shell(vec2 p, vec2 a, vec2 ba, vec2 q, float r, float d, vec3 low, vec4 par){
  float l = max(sqrt(dot(ba, ba)), 1e-3);
  vec2 t = ba / l, no = vec2(-t.y, t.x);
  float s = dot(p - a, t), v = dot(p - a, no);
  bool link = par.z > 0.0;
  vec2 nn = link ? no * clamp(v / max(r, 1e-4), -1.0, 1.0) : q / max(r, 1e-4);
  float in1 = length(nn);
  nn *= min(1.0, 0.995 / max(in1, 1e-4));
  vec3 n = vec3(nn, sqrt(max(0.0, 1.0 - dot(nn, nn))));
  float cov = clamp((r - d) / uPx + 0.5, 0.0, 1.0);
  float band = min(max(0.045, 1.6 * uPx), r * 0.42);
  float edge = smoothstep(band * 1.7, 0.0, r * (1.0 - in1)) * smoothstep(0.02, 0.13, r);
  float up = dot(nn, vec2(-0.42, 0.91));
  vec3 c = lit(vec3(0.022, 0.02, 0.03), n, p, par.x * 0.62, par.y);
  c += uSky * edge * smoothstep(0.05, 0.85, up) * par.x * 0.42;
  c += low * edge * smoothstep(0.05, 0.85, -up);
  float al = cov;
  float e = abs(v) - r;
  if (link && cov < 1.0 && e < par.z && s > 0.0 && s < l) {
    // Hair, lying toward the foot.
    float k = (s + par.w - max(e, 0.0) * 0.9) / 0.12, id = floor(k);
    float len = par.z * (0.3 + 0.7 * hash(vec2(id, v > 0.0 ? 3.0 : 7.0)));
    float w = 0.017 * max(0.0, 1.0 - max(e, 0.0) / len);
    float fine = max(w, uPx * 0.5);
    float hair = clamp((fine - abs(fract(k) - 0.5) * 0.12) / uPx + 0.5, 0.0, 1.0) * min(1.0, w / (uPx * 0.5)) * 0.85;
    vec3 hc = uSky * (0.03 + 0.12 * max(0.0, up)) + vec3(0.012);
    c = mix(hc, c, cov);
    al = max(cov, hair);
  }
  return vec4(c, al);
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
  } else if (type == 10) { // a cord of two strands
    float w = max(r, uPx * 0.5);
    float al = clamp((w - d) / uPx + 0.5, 0.0, 1.0) * min(1.0, r / (uPx * 0.5)) * vTint.a;
    if (al <= 0.0) discard;
    float len = sqrt(bb);
    float v = dot(p - a, vec2(-ba.y, ba.x)) / (len * w);
    float strand = abs(sin(((vPar.z + h * len) * vPar.w + v * 0.3) * 3.14159));
    // From far off it is only a line.
    float near = clamp(w / uPx * 0.45 - 0.5, 0.0, 1.0);
    vec3 c = vTint.rgb * mix(1.0, (0.5 + 0.62 * sqrt(strand)) * (1.0 - 0.3 * v * v), near);
    o = vec4(c * al, al * (1.0 - vPar.x));
  } else if (type == 11) { // a piece of a ribbon of light
    float along = dot(p - a, ba) / bb;
    if (along < 0.0 || along > 1.0 || bb < 1e-5) discard; // a piece of no length has no sides
    float w = max(mix(vDim.x, vDim.y, along), uPx * 0.5);
    float v = abs(dot(p - a, vec2(-ba.y, ba.x))) / (sqrt(bb) * w);
    float al = smoothstep(1.0, 0.25, v) * mix(vPar.y, vPar.z, along) * min(1.0, mix(vDim.x, vDim.y, along) / (uPx * 0.5));
    o = vec4(vTint.rgb * al, al * (1.0 - vPar.x));
  } else if (type == 14) { // a cut-out, turning on its thread
    vec2 X = ba, Y = vDim.xy;
    float det = X.x * Y.y - X.y * Y.x;
    det = abs(det) < 1e-4 ? 1e-4 : det;
    vec2 w = vec2((p.x - a.x) * Y.y - (p.y - a.y) * Y.x, X.x * (p.y - a.y) - X.y * (p.x - a.x)) / det;
    float mark;
    float cov = clamp(0.5 - cutout(w, int(vPar.x + 0.5), mark) * sqrt(abs(det)) / uPx, 0.0, 1.0) * min(1.0, abs(det) / (uPx * uPx * 4.0));
    if (cov <= 0.0) discard;
    vec3 n = normalize(vec3(vPar.w, 0.25 + w.y * 0.2, 0.75)); // it faces the way it has turned
    vec3 c = lit(vTint.rgb * (1.0 - 0.5 * mark), n, p, 0.0, vPar.y) + vTint.rgb * vPar.z;
    float al = cov * vTint.a;
    o = vec4(c * al, al);
  } else if (type == 12) { // a paper lantern, with something alive in it
    float len = sqrt(bb);
    vec2 ax = ba / len, no = vec2(-ax.y, ax.x);
    float u = dot(p - a, ax) / len;      // 0 at the foot, 1 at the neck
    float v = dot(p - a, no), w = u * 2.0 - 1.0;
    float hoop = sin(u * 31.4);
    float rr = vDim.x * pow(max(0.0, 1.0 - w * w), 0.4) * (0.985 + 0.015 * hoop);
    float cov = clamp((rr - abs(v)) / uPx + 0.5, 0.0, 1.0) * step(0.0, u) * step(u, 1.0);
    if (cov <= 0.0) discard;
    float s = clamp(v / max(rr, 1e-3), -1.0, 1.0);
    float cell = (asin(s) + vPar.x) * 1.91; // twelve ribs, and you see six
    float side = fract(cell) - 0.5;
    float rib = smoothstep(0.42, 0.5, abs(side));
    vec3 n = vec3(no * (s * 0.92 + side * 0.3) + ax * (w * 0.62 + 0.1 * hoop), 0.0);
    n = normalize(vec3(n.xy, sqrt(max(0.05, 1.0 - dot(n.xy, n.xy)))));
    // Hot where the light sits, amber through the paper, rust where it turns away.
    vec2 f = vec2(s - vPar.z, w + 0.18);
    float near = exp(-dot(f, f) * mix(1.9, 1.35, vPar.w)) * vPar.y;
    float grain = 0.93 + 0.14 * hash(floor(vec2(cell * 9.0, u * 26.0)));
    vec3 glow = mix(vec3(0.3, 0.075, 0.018), vTint.rgb, smoothstep(0.02, 0.5, near));
    glow = mix(glow, vec3(1.2, 0.86, 0.48), smoothstep(0.45, 1.1, near));
    float ink = max(rib * 0.8, smoothstep(0.55, 1.0, -hoop) * 0.16);
    vec3 c = lit(vTint.rgb * 0.3, n, p, 0.3, 0.12) * (1.0 - 0.7 * ink);
    c += glow * grain * (0.3 + 0.72 * near) * (1.0 - ink * mix(1.0, 0.6, near)) * (1.0 - 0.3 * abs(side));
    o = vec4(c * cov, cov);
  } else if (type == 13) { // somebody wound up in silk
    float cov = clamp((r - d) / uPx + 0.5, 0.0, 1.0);
    if (cov <= 0.0) discard;
    float len = sqrt(bb);
    vec2 ax = ba / len, no = vec2(-ax.y, ax.x);
    float along = dot(p - a, ax), past = along - clamp(along, 0.0, len);
    float s = clamp(dot(p - a, no) / sqrt(max(1e-4, r * r - past * past)), -1.0, 1.0);
    float th = asin(s) + vPar.y, k = vPar.w;
    // Laid on in passes that cross, each over the end of the last.
    float pass = sin(along * 4.6 + th * 1.2 + sin(th * 2.0) * 0.4);
    float over = smoothstep(-0.3, 0.3, pass);
    float a1 = (along * k + th * 0.9) * 6.2831, a2 = (along * k * 0.87 - th * 1.1) * 6.2831;
    float fine = clamp(1.6 - uPx * k * 2.6, 0.0, 1.0); // too far off to count them
    float wind = mix(sin(a1), sin(a2), over) * fine;
    vec2 nn = q / max(r, 1e-4) + ax * mix(cos(a1), cos(a2), over) * 0.2 * fine;
    nn *= min(1.0, 0.98 / max(length(nn), 1e-4));
    vec3 n = vec3(nn, sqrt(max(0.0, 1.0 - dot(nn, nn))));
    float seam = 1.0 - 0.34 * exp(-pow(pass * 3.4, 2.0));
    vec3 alb = vTint.rgb * mix(vec3(0.42, 0.36, 0.34), vec3(1.0), smoothstep(-1.0, 0.8, wind)) * seam;
    vec3 c = lit(alb, n, p, vPar.x, 0.05);
    c += vTint.rgb * vec3(1.0, 0.78, 0.5) * vPar.z * (0.35 + 0.65 * n.z * n.z) * (0.7 + 0.3 * wind) * seam;
    float al = cov * vTint.a;
    o = vec4(c * al, al);
  } else if (type == 8) {
    vec4 c = shell(p, a, ba, q, r, d, vTint.rgb, vPar);
    float al = c.a * vTint.a;
    if (al <= 0.0) discard;
    o = vec4(c.rgb * al, al);
  } else if (type == 9) { // the shadow of a long thing, softer where it is further from the wall
    float x = min(1.0, d / max(r, 1e-4));
    float f = 1.0 - x * x;
    float al = f * f * vTint.a * mix(1.0, vPar.x, h);
    o = vec4(vTint.rgb * al, al);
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

  if (uFar > 0.0) { // it belongs to the wall behind, and is as far away
    float high = smoothstep(-19.0, 17.0, p.y);
    float up2 = high * high;
    vec3 air = uFog * (0.16 + 0.95 * up2) + uLow * (1.0 - high) * 0.55;
    o.rgb = mix(o.rgb * (0.3 + 0.7 * up2), air * o.a, uFar);
  }
}`;
