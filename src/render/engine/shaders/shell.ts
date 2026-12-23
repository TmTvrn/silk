/**
 * Her limbs, and whatever else of her is a rounded link. It uses the pen, and `lit`.
 *
 * A palp or a small plate is a plain `shell` or `plate`. The long bones of a leg are
 * whole drawings, one to a bone: they come by the same road, `rim` saying which bone
 * and `gloss` how far it is bowed (see weaver/legs/drawLeg.ts).
 */
export const SHELL = `
// Her wash is a dirty grey. It takes how bright the floor is, and only some of the colour.
vec3 soot(vec3 c){ return mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, 0.5) * vec3(0.98, 1.0, 1.03); }

// The edge of a shadow, as a pen leaves it: strokes let in from the dark side, one beside the next, each as far as it happens to go.
float combed(float f, float at, float gap, float reach, float seed){
  at += (mottle(vec2(at * 2.0, seed)) - 0.5) * gap * 3.0 + f * f * gap * 1.6;
  float row = floor(at / gap), own = hash(vec2(row, seed)), tip = reach - 0.1 + 0.95 * own * own;
  float w = 0.5 * clamp((tip - f) / 0.7, 0.0, 1.0) * (0.4 + 0.5 * hash(vec2(row, seed + 3.0)));
  float px = uPx / gap;
  float stroke = clamp((w - abs(fract(at / gap) - 0.5)) / px + 0.5, 0.0, 1.0) * min(1.0, w / (px * 0.5));
  return mix(smoothstep(reach + 0.55, reach - 0.1, f) * 0.85, stroke, clamp(0.55 / px - 0.7, 0.0, 1.0));
}

// Ink on a long thing that has been whittled to an edge: worn pale on the side of the light, and black on the other.
// f is 1 at the edge nearest the light and -1 at the far one; g is a place on it, across and then along.
vec3 whittled(float f, vec2 g, float r, float tone, float into, float seed, vec2 p, out float ink){
  // It is worn in some places and not in others.
  float worn = mottle(vec2(g.y * 0.75, seed + 4.0));
  float reach = 0.32 - 0.5 * worn - 0.2 * tone + (mottle(vec2(g.y * 2.2, seed)) - 0.5) * 0.5;
  float slant = g.y + g.x * 0.4;
  ink = smoothstep(reach - 0.06, reach - 0.2, f + 0.14 * mottle(vec2(g.y * 9.0, seed)));
  ink = max(ink, combed(f, slant, 0.07, reach, seed));
  ink = max(ink, combed(f, g.y + g.x * 0.15, 0.045, reach + 0.05, seed + 8.0) * 0.85);
  // The grain, scratched along the pale of it.
  ink = max(ink, hatch(vec2(g.y, g.x), 0.05, 0.36 * (1.25 - worn), seed + 2.0) * 0.7);
  float face = smoothstep(reach - 0.4, reach + 0.3, f);
  vec3 alb = mix(vec3(0.05, 0.055, 0.065), vec3(0.33, 0.335, 0.315) * (0.4 + tone * 0.8) * (0.4 + 0.9 * worn) * (0.55 + 0.65 * smoothstep(0.1, 0.8, f)), face);
  vec3 n = normalize(vec3(-0.42 * f, 0.75 * f + 0.1, 0.75));
  ink = max(ink, contour(into, g.y, clamp(r * 0.24, 0.028, 0.05), seed));
  return soot(lit(alb * stain(g * 1.6, 0.0, seed), n, p, 0.0, 0.0));
}

float swell(float u, float c, float w){ u = (u - c) / w; return exp(-u * u); }
// A step in the turning: sharp on one side, and dying away on the other.
float lip(float u, float c, float away){ return smoothstep(c - 0.012, c, u) * exp(-max(0.0, u - c) * away); }

// Half as thick as each bone is, from one end to the other, off a lathe with a bad bearing. cuts is where the chisel went in.
float turned(int kind, float u, vec3 own, out vec3 cuts){
  if (kind == 7) { // a hook
    cuts = vec3(-1.0);
    return 0.075 * pow(1.0 - u, 0.7) + 0.004;
  }
  if (kind == 2) { // the thigh: a baluster
    cuts = vec3(0.15 + 0.06 * own.x, 0.58 + 0.14 * own.y, 0.9);
    return 0.135 + 0.15 * swell(u, 0.3 + 0.1 * own.z, 0.19) + 0.06 * lip(u, cuts.y, 7.0) + 0.05 * lip(-u, -cuts.x, 14.0) + 0.09 * smoothstep(0.89, 0.97, u);
  }
  if (kind == 3) { // the shin: bamboo
    cuts = vec3(0.075, 0.36 + 0.12 * own.x, 0.68 + 0.1 * own.y);
    return 0.115 - 0.045 * u + 0.09 * lip(-u, -0.075, 9.0) + 0.075 * swell(u, 0.21 + 0.05 * own.z, 0.1) + 0.045 * lip(u, cuts.y, 9.0) + 0.04 * lip(u, cuts.z, 11.0) + 0.03 * swell(u, 1.0, 0.03);
  }
  cuts = vec3(0.09, 0.2 + 0.1 * own.x, -1.0); // the needle
  return mix(0.075, 0.012, pow(u, 0.8)) + 0.035 * swell(u, 0.03, 0.05) + 0.025 * lip(u, cuts.y, 6.0);
}

vec4 longBone(vec2 p, vec2 a, vec2 t, float l, float k, float tone, vec3 low, vec4 par){
  int kind = int(par.x + 0.5);
  vec2 no = vec2(-t.y, t.x);
  float s = dot(p - a, t), v = dot(p - a, no), u = clamp(s / l, 0.0, 1.0);
  vec3 own = vec3(hash(vec2(par.w, 1.7)), hash(vec2(par.w, 2.3)), hash(vec2(par.w, 3.1)));
  vec3 cuts;
  float r = turned(kind, u, own, cuts) * k;
  if (kind == 4) r += 0.055 * tone * k * (1.0 - u); // it is a sickle now
  // Bowed, and then crooked where it was cut, like a twig at the joint.
  float node = kind == 7 ? 0.5 : cuts.y;
  v -= 4.0 * u * (1.0 - u) * par.y + min(u / node, (1.0 - u) / (1.0 - node)) * (own.x > 0.5 ? 1.0 : -1.0) * (0.05 + 0.07 * own.z) * k * (kind == 4 ? 0.5 : kind == 7 ? 0.0 : 1.0);
  float over = s - clamp(s, 0.0, l), d = length(vec2(over, v));
  if (d > r + 0.3 * k) return vec4(0.0);
  float at = s + par.w * 11.0, seed = par.w + float(kind) * 3.0;
  float way = v > 0.0 ? 1.0 : -1.0;
  float R = r * (1.0 + 0.34 * (mottle(vec2(at * 1.5, seed + way)) - 0.5)) + (mottle(vec2(at * 5.0, seed - way)) - 0.5) * 0.02 * k;
  float cov = clamp((R - d) / uPx + 0.5, 0.0, 1.0);
  float x = clamp(v / R, -1.0, 1.0);
  // Which way round the light is. A leg that hangs straight still has a pale side.
  float toward = dot(no, vec2(-0.42, 0.91));
  toward /= abs(toward) * 0.65 + 0.35;
  float ink;
  vec2 g = vec2(v, at);
  vec3 c;
  if (kind == 7) {
    c = soot(lit(vec3(0.56, 0.53, 0.46) * stain(g * 2.0, 0.0, seed), vec3(0.0, 0.5, 0.86), p, 0.0, 0.0));
    // Its root is still wet with ink, and so is its far side.
    ink = max(contour(R - d, at, 0.014, seed), smoothstep(0.02, -0.02, u - 0.16 - 0.1 * x));
    ink = max(ink, clamp((-0.35 - x * toward) * R / uPx + 0.5, 0.0, 1.0) * 0.85);
  } else if (kind == 4) {
    // Ink at the ankle, horn at the point; and when she means it, red to the root. low is then the red.
    float horn = max(smoothstep(0.58, 0.95, u + (mottle(g * vec2(9.0, 5.0)) - 0.5) * 0.3) , tone * 0.9);
    c = whittled(x * toward, g, r, 0.6, R - d, seed, p, ink);
    ink = mix(max(ink, 0.82), ink * 0.45, horn);
    c = mix(c, soot(lit(vec3(0.62, 0.58, 0.5) * stain(g, 0.0, seed), vec3(0.0, 0.5, 0.86), p, 0.0, 0.0)), horn);
    c = mix(c, low * (0.75 + 0.5 * mottle(g * vec2(14.0, 4.0))), tone);
    ink *= 1.0 - 0.75 * tone;
  } else {
    c = whittled(x * toward, g, r, tone, R - d, seed, p, ink);
    c += low * smoothstep(-0.5, -0.9, x * toward) * 0.5;
  }
  // The cuts go round it, twice, and a little past the edge.
  vec3 to = abs((u - cuts) * l - 0.22 * k * (0.5 - x * x) * r / 0.15 * 0.3);
  float near = min(to.x, min(to.y, to.z));
  vec3 again = abs(to - 0.065 * k);
  float wide = 0.02 * k * (0.6 + 0.9 * mottle(vec2(v * 9.0, seed)));
  float cut = clamp((wide - near) / uPx + 0.5, 0.0, 1.0);
  cut = max(cut, clamp((wide * 0.5 - min(again.x, min(again.y, again.z))) / uPx + 0.5, 0.0, 1.0) * 0.7) * (kind == 4 ? 1.0 - tone : 1.0);
  ink = max(ink, cut);
  float past = cut * clamp((R + 0.028 * k - abs(v)) / uPx + 0.5, 0.0, 1.0);
  c = mix(c, NIB, ink * 0.95);
  float al = max(cov, over == 0.0 ? past : 0.0);
  float e = abs(v) - R;
  if (kind < 4 && cov < 1.0 && over == 0.0 && e > -uPx) {
    // Bristles: a tuft at the knee, a few strays along the underside, nothing much anywhere else. They lie toward the foot.
    float knee = kind == 2 ? smoothstep(0.8, 0.88, u) : smoothstep(0.24, 0.08, u);
    float tuft = max(knee * 0.8, smoothstep(0.56, 0.68, mottle(vec2(at * 1.1, seed + way * 5.0))) * (toward * way < 0.0 ? 0.75 : 0.25));
    float q = (at - max(e, 0.0) * (0.7 + 1.8 * e / k)) / (0.1 * k), id = floor(q);
    float h1 = hash(vec2(id, seed + way)), h2 = hash(vec2(id, seed + way * 2.0 + 9.0));
    float len = k * (0.06 + 0.2 * h2 * h2) * step(h1, tuft);
    float w = 0.014 * k * max(0.0, 1.0 - max(e, 0.0) / max(len, 1e-3));
    float hair = clamp((max(w, uPx * 0.5) - abs(fract(q) - 0.3 - 0.4 * h2) * 0.1 * k) / uPx + 0.5, 0.0, 1.0) * min(1.0, w / (uPx * 0.5));
    c = mix(NIB, c, max(cov, 0.0));
    al = max(al, hair);
  }
  return vec4(c, al);
}

// A knuckle: a burr of the same wood, pared down with a knife and not very evenly. t is out, away from the crook of the leg.
vec4 knuckle(vec2 q, vec2 t, float r, vec3 low, float seed){
  vec2 no = vec2(-t.y, t.x), w = vec2(dot(q, t), dot(q, no)) / r;
  float o1 = hash(vec2(seed, 5.0)), o2 = hash(vec2(seed, 6.0));
  float th = atan(w.y, w.x), far = length(w);
  // A spur outward, and where the knife has been, flat.
  float rim = 0.78 + 0.2 * pow(max(0.0, cos(th - 0.5 * (o1 - 0.5))), 5.0) + 0.07 * cos(th * 3.0 + o1 * 6.3) + 0.05 * abs(sin(th * 2.5 + o2 * 6.3));
  float into = (rim - far) * r;
  float cov = clamp(into / uPx + 0.5, 0.0, 1.0);
  if (cov <= 0.0) return vec4(0.0);
  vec2 lamp = vec2(dot(t, vec2(-0.42, 0.91)), dot(no, vec2(-0.42, 0.91)));
  // Two planes, and the edge between them a little bent.
  float f = dot(w, lamp) + 0.22 * dot(w, vec2(-lamp.y, lamp.x)) * (o2 - 0.3);
  float edge = f + 0.06 - 0.12 * o1;
  float face = smoothstep(-0.05, 0.05, edge);
  float dark = mix(1.0 - 0.25 * smoothstep(-0.2, 0.0, edge), 0.45 - 0.45 * smoothstep(0.0, 0.7, edge), face);
  float ink = shadowed(vec2(dot(w, lamp), dot(w, vec2(-lamp.y, lamp.x)) + 0.3 * f) * r, 0.07, dark, seed);
  ink = max(ink, clamp((0.013 * face * step(o1 * 0.5, mottle(w * 3.0 + seed)) - abs(edge - 0.01) * r) / uPx + 0.5, 0.0, 1.0));
  // The rings of it, on the pared side.
  vec2 heart = w - lamp * (0.12 + 0.14 * o2);
  float ring = length(heart * vec2(1.0, 1.25)) + 0.1 * mottle(w * 4.0 + seed);
  float near = min(abs(ring - 0.09), min(abs(ring - 0.26), abs(ring - 0.44)));
  ink = max(ink, face * clamp((0.009 - near * r) / uPx + 0.5, 0.0, 1.0) * smoothstep(0.25, 0.5, mottle(vec2(th * 1.5, ring * 6.0 + seed))) * 0.85);
  ink = max(ink, contour(into, th * r * 2.0, 0.045, seed));
  vec3 n = vec3((t * w.x + no * w.y) * 0.5, 0.8);
  vec3 c = soot(lit(mix(vec3(0.05), vec3(0.4, 0.4, 0.37), face) * stain(q * 2.0 + seed, 0.0, seed), n, vP, 0.0, 0.0));
  c += low * smoothstep(-0.45, -0.8, f) * 0.5;
  return vec4(mix(c, NIB, ink * 0.95), cov);
}

// What she has bound a stump with: turns of thread, each laid a little crooked on the last. low is the silk.
vec4 binding(vec2 p, vec2 a, vec2 t, float l, float ra, float rb, vec3 low, float seed){
  vec2 no = vec2(-t.y, t.x);
  float s = dot(p - a, t), v = dot(p - a, no);
  float r = mix(ra, rb, clamp(s / l, 0.0, 1.0));
  float x = v / r;
  float turns = max(2.0, floor(l / 0.1));
  float lean = 0.05 * x + 0.05 * (1.0 - x * x);
  float row = clamp(floor((s - lean) / l * turns), 0.0, turns - 1.0);
  float own = hash(vec2(row, seed)), y = (s - lean) / l * turns - row - 0.5 + x * (own - 0.5) * 0.7;
  float R = r * (0.93 + 0.16 * own);
  float into = min((0.56 - abs(y)) * l / turns, R - abs(v));
  float cov = clamp(into / uPx + 0.5, 0.0, 1.0);
  if (cov <= 0.0) return vec4(0.0);
  float toward = dot(no, vec2(-0.42, 0.91)) * x;
  float ink = combed(toward, s + v * 0.2, 0.04, -0.35, seed + row);
  ink = max(ink, contour(into, v * 3.0 + row, 0.02, seed + row));
  vec3 c = low * (0.72 + 0.35 * own) * stain(vec2(v, s) * 3.0, 0.0, seed) * 0.72;
  return vec4(mix(c, NIB, ink * 0.88), cov);
}

// A handkerchief hung by two corners, and let down as far as drop. slack is how near together they are; low is the linen.
vec4 linen(vec2 p, vec2 a, vec2 t, float l, float drop, float slack, float t0, vec3 low){
  float s = dot(p - a, t), u = s / l;
  float down = -dot(p - a, vec2(-t.y, t.x)) - sin(clamp(u, 0.0, 1.0) * 3.14159) * (0.12 + slack * 0.5);
  float fall = clamp(down / drop, 0.0, 1.0);
  // The folds start together at the corners, spread, and wander.
  float lie = u + fall * (0.05 * sin(t0 * 2.1 + u * 6.0) + 0.02 * sin(u * 19.0)) / max(1.0, l * 0.4);
  float fold = lie * 5.5 + 0.35 * mottle(vec2(lie * 5.0, 3.0)), wave = sin(fold * 6.2831853);
  float into = min(min(down, drop + 0.07 * wave * (0.5 + slack) - down), min(lie, 1.0 - lie) * l + 0.03 * sin(down * 5.0));
  float cov = clamp(into / uPx + 0.5, 0.0, 1.0);
  if (cov <= 0.0) return vec4(0.0);
  // Down each fold a stroke or two from the top, and some up from the hem that never reach it.
  float ink = combed(1.0 - 2.0 * fall, lie * l, 0.075, -0.1 - 0.5 * wave, 2.0) * 0.8;
  ink = max(ink, combed(2.0 * fall - 1.0, lie * l, 0.055, -0.35 - 0.55 * wave, 5.0) * 0.8);
  ink = max(ink, clamp((0.02 * smoothstep(1.0, 0.2, fall * (0.7 + 0.6 * hash(vec2(floor(fold), 4.0)))) - abs(fract(fold) - 0.75) * l / 5.5) / uPx + 0.5, 0.0, 1.0));
  // A hem, and the stitches in it.
  float stitch = step(0.4, fract((into == down || into > drop - down - 0.2 ? s : down) * 7.0));
  ink = max(ink, stitch * clamp((0.012 - abs(into - 0.13)) / uPx + 0.5, 0.0, 1.0) * 0.8);
  ink = max(ink, contour(into, s + down, 0.04, 3.0));
  vec3 c = soot(lit(low * (0.42 + 0.16 * wave) * stain(vec2(s, down), 0.0, 6.0), vec3(0.0, 0.3, 0.95), p, 0.0, 0.0));
  return vec4(mix(c, NIB, ink * 0.9), cov);
}

vec4 shell(vec2 p, vec2 a, vec2 ba, vec2 q, float r, float d, float tone, vec3 low, vec4 par){
  float l = max(sqrt(dot(ba, ba)), 1e-3);
  vec2 t = dot(ba, ba) > 1e-6 ? ba / l : vec2(0.0, 1.0);
  if (par.x > 1.5) {
    if (par.x > 7.5) return linen(p, a, t, l, par.y, tone, par.w, low);
    if (par.x > 5.5 && par.x < 6.5) return binding(p, a, t, l, vDim.x, vDim.y, low, par.w);
    if (par.x > 4.5 && par.x < 5.5) return knuckle(p - a, t, vDim.x, low, par.w);
    return longBone(p, a, t, l, vDim.x / 0.42, tone, low, par);
  }
  // A plain one. Thin where it is in the middle, and knobbed at the ends if it is a link.
  vec2 no = vec2(-t.y, t.x);
  float s = dot(p - a, t), v = dot(p - a, no);
  bool link = par.z > 0.0;
  float at = s + par.w, seed = link ? 1.0 + par.w : 2.0, way = v > 0.0 ? 1.0 : -1.0;
  float u = clamp(s / l, 0.0, 1.0);
  float R = r * (link ? 0.8 + 0.3 * swell(u, 0.0, 0.1) + 0.3 * swell(u, 0.96, 0.05) + 0.16 * lip(u, 0.42, 4.0) : 1.0);
  R += (mottle(vec2(at * 2.6, 7.0 + way * 4.0)) - 0.5) * min(0.09, r * 0.3);
  float cov = clamp((R - d) / uPx + 0.5, 0.0, 1.0);
  float x = link ? v / max(R, 1e-4) : dot(q, vec2(-0.42, 0.91)) / max(R, 1e-4);
  float toward = link ? dot(no, vec2(-0.42, 0.91)) : 1.0;
  toward /= abs(toward) * 0.5 + 0.5;
  float ink;
  vec3 c = whittled(clamp(x, -1.0, 1.0) * toward, vec2(v, at), r, tone * 0.6, R - d, seed, p, ink);
  if (link) ink = max(ink, clamp((0.012 - min(abs(u - 0.42), abs(u - 0.9)) * l) / uPx + 0.5, 0.0, 1.0));
  c += low * smoothstep(-0.5, -0.9, x * toward) * 0.5;
  c = mix(c, NIB, ink * 0.95);
  float al = cov, e = abs(v) - R;
  if (link && cov < 1.0 && e < par.z && s > 0.0 && s < l) {
    float k = (at - max(e, 0.0) * 0.9) / 0.1, id = floor(k), own = hash(vec2(id, 5.0 + way * 2.0));
    float len = par.z * own * 1.3 * step(0.5, hash(vec2(id, 15.0 + way)));
    float w = 0.013 * max(0.0, 1.0 - max(e, 0.0) / max(len, 1e-3));
    c = mix(NIB, c, cov);
    al = max(cov, clamp((max(w, uPx * 0.5) - abs(fract(k) - 0.3 - 0.4 * own) * 0.1) / uPx + 0.5, 0.0, 1.0) * min(1.0, w / (uPx * 0.5)));
  }
  return vec4(c, al);
}
`;
