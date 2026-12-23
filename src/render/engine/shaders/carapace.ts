/**
 * The pieces of her that are drawn whole: what she has for a body, and for a face. All of it might have been found at the
 * bottom of a workbasket: a dented thimble, turned black wood, horn, a clothes peg, bone needles, a hood cut out
 * with a blunt knife. It uses the pen, and `lit`.
 */

/** The kinds. */
export const LID = 0;
export const TURNED = 1;
export const HOOD = 2;
export const HOLLOW = 3;
export const BROW = 4;
export const EYE = 5;
export const JAW = 6;
export const NEEDLE = 7;
export const PEG = 8;

/** x, y toward her head, and how high that corner stands. */
type Corner = readonly [number, number, number];

/** Her back, from the left of her head round by the right. The high corners are where the ridges run out, one to each hip. */
const LID_EDGE: readonly Corner[] = [
  [-0.3, 1.0, 0.1], [0.34, 1.02, 0.1], [0.94, 0.94, 0.2], [1.06, 0.52, 0.05], [1.37, 0.32, 0.2], [1.21, -0.04, 0.05], [1.31, -0.44, 0.2], [1.06, -0.68, 0.05],
  [0.9, -1.08, 0.2], [0.02, -1.14, 0.12], [-0.98, -0.98, 0.2], [-1.12, -0.54, 0.05], [-1.39, -0.26, 0.2], [-1.16, 0.06, 0.05],
  [-1.29, 0.44, 0.2], [-1.02, 0.58, 0.05], [-0.86, 0.97, 0.2]
];
/** The hood, the same way about. Its corners droop, one lower than the other. */
const HOOD_EDGE: readonly Corner[] = [
  [-0.42, 0.1, 0.1], [0.36, 0.03, 0.16], [0.86, 0.5, 0.16], [0.98, 0.98, 0.1], [1.24, 1.36, 0.12], [1.13, 1.62, 0.02], [0.8, 1.42, 0.1],
  [0.02, 1.38, 0.3], [-0.78, 1.44, 0.1], [-1.05, 1.74, 0.02], [-1.17, 1.4, 0.12], [-0.95, 0.94, 0.1], [-0.8, 0.46, 0.16]
];
/** Half a brow, from where it hinges, at her temple, to where the two nearly meet. */
const BROW_EDGE: readonly Corner[] = [
  [-0.16, 0.02, 0.0], [0.3, -0.3, 0.02], [0.96, -0.27, 0.04], [1.06, 0.06, 0.12], [0.9, 0.26, 0.0], [0.42, 0.13, 0.02], [-0.12, 0.31, 0.0]
];

const num = (v: number): string => v.toFixed(3);

/**
 * A thing cut in planes: one from each side of its edge up to a smaller, flatter top, all with their own slope. The
 * functions it writes give how far in b is, and by reference the plane's lean, how far that is up from the middle to
 * the edge, how near the line between two planes, and which plane it is.
 */
const cut = (name: string, edge: readonly Corner[], [cx, cy]: readonly [number, number], top: number, high: number): string => `
const vec3 ${name}_EDGE[${edge.length}] = vec3[${edge.length}](${edge.map((e) => `vec3(${e.map(num).join(", ")})`).join(", ")});
float ${name}(vec2 b, out vec3 lean, out float m, out float ridge, out float plane){
  const vec2 mid = vec2(${num(cx)}, ${num(cy)});
  float d = 1e3, s = 1.0;
  lean = vec3(0.0, 0.0, 1.0); m = 0.0; ridge = 1.0; plane = 0.0;
  vec3 A = ${name}_EDGE[${edge.length - 1}];
  for (int i = 0; i < ${edge.length}; i++) {
    vec3 B = ${name}_EDGE[i];
    vec2 e = A.xy - B.xy, w = b - B.xy;
    float t = clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    vec2 off = w - e * t;
    d = min(d, dot(off, off));
    bvec3 c = bvec3(b.y >= B.y, b.y < A.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
    vec2 ca = A.xy - mid, cb = B.xy - mid, cp = b - mid;
    float whole = ca.x * cb.y - ca.y * cb.x;
    float u = (cp.x * cb.y - cp.y * cb.x) / whole, v = (ca.x * cp.y - ca.y * cp.x) / whole;
    if (u >= 0.0 && v > 0.0) {
      m = u + v;
      ridge = min(u * abs(whole) / length(cb), v * abs(whole) / length(ca));
      plane = float(i);
      lean = cross(vec3(ca * ${num(1 - top)}, A.z - ${num(high)}), vec3(cb * ${num(top)} - ca * ${num(top)}, 0.0));
      lean = normalize(lean * sign(lean.z));
    }
    A = B;
  }
  return -s * sqrt(d);
}
`;

export const CARAPACE = `
${cut("lid", LID_EDGE, [-0.06, -0.14], 0.46, 0.5)}
${cut("hood", HOOD_EDGE, [0.03, 0.88], 0.56, 0.45)}
${cut("brow", BROW_EDGE, [0.5, -0.03], 0.6, 0.2)}

vec2 swung(vec2 q, float a){ float c = cos(a), s = sin(a); return vec2(q.x * c + q.y * s, q.y * c - q.x * s); }

// One plane of her: the stain, and the strokes laid over it. q is the place, strokes along x; n the way it faces; dark is
// added to the shadow, and tone to what is left pale.
vec3 planed(vec2 q, vec3 n, float in1, float dark, float tone, float gap, float seed, vec2 p, vec3 low){
  float up = dot(n, vec3(-0.42, 0.74, 0.52));
  float shade = clamp(0.98 - up * 1.05 + dark + (mottle(q * vec2(0.8, 1.5) + seed) - 0.5) * 0.5, 0.0, 1.15);
  float ink = shadowed(q, gap, shade, seed);
  // Finer ones between, and a stray scratch or two even where the light is.
  ink = max(ink, 0.7 * hatch(swung(q, 0.16), gap * 0.55, 0.42 * smoothstep(0.25, 0.7, shade), seed + 5.0));
  ink = max(ink, 0.55 * hatch(swung(q, -0.5), gap * 2.3, 0.07, seed + 9.0));
  vec3 alb = mix(vec3(0.035, 0.04, 0.05), vec3(0.34, 0.385, 0.38) * (0.4 + tone), smoothstep(0.0, 0.95, up)) * stain(q, in1, seed);
  // The water was dirty, and ran.
  alb *= mix(vec3(0.7, 0.74, 0.78), vec3(1.28, 1.24, 1.16), smoothstep(0.25, 0.75, mottle(q * 1.7 + seed * 3.0)));
  vec3 c = soot(lit(alb, n, p, 0.0, 0.0)) + low * 0.12 * max(0.0, -n.y);
  return mix(c, NIB, ink * 0.95);
}

// X and Y are which way the square lies in the shaft; par.yzw are whatever that kind needs. Places are in her own measure, as the hips are.
vec4 carapace(vec2 q, vec2 X, vec2 Y, float scale, int kind, vec2 p, vec3 low, vec4 par){
  const float U = 1.16;
  vec2 on = q * vec2(length(vSeg.zw - vSeg.xy), length(vDim.xy)), b = on / U;
  float d = 0.0, m, ridge, plane;
  vec3 lean, c = NIB;

  if (kind == ${LID} || kind == ${HOOD} || kind == ${BROW}) {
    bool isLid = kind == ${LID}, isBrow = kind == ${BROW};
    b += (vec2(mottle(on * 2.2), mottle(on * 2.2 + 20.0)) - 0.5) * 0.075 + (vec2(mottle(on * 8.0), mottle(on * 8.0 + 20.0)) - 0.5) * 0.022; // not a ruled line among them
    d = isLid ? lid(b, lean, m, ridge, plane) : isBrow ? brow(b - par.yz, lean, m, ridge, plane) : hood(b + vec2(0.0, 0.85), lean, m, ridge, plane);
    float top = isLid ? 0.46 : isBrow ? 0.6 : 0.56;
    float seed = plane + 2.0;
    vec2 out2 = isLid ? b - vec2(-0.06, -0.14) : isBrow ? b - par.yz - vec2(0.5, -0.03) : b - vec2(0.03, 0.03);
    float an = atan(out2.y, out2.x) + 9.0;
    // Chipped, here and there.
    d -= 0.16 * max(0.0, mottle(vec2(an * 3.7, 4.0)) - 0.72);
    bool flat1 = m < top;
    if (flat1) { lean = normalize(vec3(-0.12, -0.16, 1.0)); seed = 1.0; }
    vec3 n = normalize(vec3(X * lean.x + Y * lean.y, lean.z));
    // Down the slope of each plane, as you would shade it.
    vec2 way = flat1 ? vec2(0.94, 0.34) : normalize(lean.xy + 1e-4);
    vec2 s = vec2(dot(on, way), dot(on, vec2(-way.y, way.x)));
    float dark = (hash(vec2(plane, 3.0)) - 0.5) * 0.24 + (flat1 ? 0.0 : 0.3 * smoothstep(0.75, 1.0, m)) + par.w;
    if (!isLid) dark += 0.8 * max(0.0, lean.y); // the front of a brow is always in its own shadow
    if (isLid) dark += 0.28 * smoothstep(0.1, 1.0, b.x) + 0.6 * smoothstep(1.3, 0.95, length(b - vec2(0.06, 0.95))); // what the head keeps the light off
    c = planed(s, n, m, dark, 0.5, isLid ? 0.13 : 0.105, seed, p, low);
    float ink = 0.0;
    if (!flat1) {
      float w = 0.03 * (0.1 + 1.2 * mottle(vec2(m * 5.0, seed))) * (1.15 - 0.5 * m);
      ink = clamp((w - ridge * U) / uPx + 0.5, 0.0, 1.0);
    }
    float brim = abs(m - top) * length(out2) / max(m, 0.1) * U;
    ink = max(ink, clamp((0.03 * (0.3 + mottle(vec2(an * 2.7, 2.0)) * 1.2) - brim) / uPx + 0.5, 0.0, 1.0));
    if (isLid) {
      // A thimble once: the dimples are in rings, and half worn away.
      float ring = floor(m / 0.11), k = floor(ring * 5.0 + 3.0);
      float turn = atan(out2.y, out2.x) * 0.15915 * k + ring * 0.4;
      vec2 pit = vec2((fract(turn) - 0.5) * 6.283 * length(out2) / k, (fract(m / 0.11) - 0.5) * 0.11 * length(out2) / max(m, 0.05));
      float hole = length(pit * vec2(1.0, 1.25)) - 0.04 * (0.6 + 0.5 * hash(vec2(floor(turn), ring)));
      float there = step(m, 0.42) * step(0.3, mottle(out2 * 3.0 + 5.0)) * smoothstep(0.03, 0.012, uPx);
      ink = max(ink, there * clamp(-hole * U / uPx + 0.5, 0.0, 1.0) * (0.5 + 0.5 * step(0.0, dot(X * pit.x + Y * pit.y, vec2(-0.5, 0.86)))));
      // And a rolled edge, with a line round inside it.
      ink = max(ink, 0.9 * clamp((0.016 - abs(d - 0.1 - 0.03 * mottle(vec2(an * 2.0, 1.0))) * U) / uPx + 0.5, 0.0, 1.0) * step(0.35, mottle(vec2(an * 2.3, 6.0))));
    }
    c = mix(c, NIB, max(ink, contour(d * U, an, isBrow ? 0.05 : isLid ? 0.062 : 0.08, 2.0)));
  } else if (kind == ${HOLLOW}) {
    // Nothing in it but ink, and a few scratches where somebody looked for a face.
    float w = 0.93 - 0.62 * smoothstep(-0.1, 0.62, b.y) + 0.05 * mottle(vec2(b.y * 5.0, b.x > 0.0 ? 1.0 : 9.0));
    d = min(w - abs(b.x), 0.62 + 0.05 * mottle(vec2(b.x * 6.0, 3.0)) - abs(b.y));
    float cheek = smoothstep(0.32, 0.02, d) * smoothstep(-0.3, 0.3, b.y);
    float pale = hatch(swung(on, b.x > 0.0 ? 1.1 : 2.0), 0.09, 0.34 * cheek, 4.0);
    c = mix(NIB, soot(lit(vec3(0.2, 0.23, 0.24), normalize(vec3(sign(b.x) * X * 0.5, 0.6)), p, 0.0, 0.0)), pale * 0.6);
  } else if (kind == ${EYE}) {
    // Paper, left bare. y is how open, z how brightly it burns, w which one it is; low is the colour of it.
    float R = scale / U;
    b /= R;
    float an = atan(b.y, b.x), open = par.y;
    float r = length(b * vec2(1.0, 1.0 + 0.1 * hash(vec2(par.w, 1.0)))) + (mottle(vec2(an * 1.3 + par.w, 2.0)) - 0.5) * 0.12;
    float lid2 = b.y + 0.8 - 1.7 * (1.0 - open) + 0.12 * b.x * b.x; // it comes down from the brow
    d = min(0.74 - r, open > 0.98 ? 1.0 : lid2);
    d = min(d, open > 0.98 ? 1.0 : 0.8 - 0.35 * (1.0 - open) - b.y);
    float shut = smoothstep(0.14, 0.06, open);
    float seam = 0.055 - abs(b.y - 0.18 + 0.32 * b.x * b.x) - 0.05 * abs(b.x);
    d = mix(d, min(seam, 0.72 - abs(b.x)), shut) * R * U;
    float wash = smoothstep(0.35, 0.8, r) * 0.22 + 0.2 * hatch(b * vec2(0.6, 1.0) * R * U, 0.05, 0.5 * smoothstep(0.1, 0.7, b.y), par.w);
    c = low * par.z * (1.0 - wash) * mix(1.0, 0.45, shut);
  } else {
    // The rest are all one thing after another down a middle: y runs from the root of it to the end, 0 to 1.
    float y = q.y * 0.5 + 0.5, x = on.x, len = length(vDim.xy) * 2.0, w = 0.0, cx = 0.0, dark = 0.0, tone = 0.4, ink = 0.0;
    float gap = 0.11, seed = par.y + float(kind);
    if (kind == ${TURNED}) {
      // Turned on a lathe, by a man in a hurry: a cup, a neck, and beads.
      float bead = abs(sin(y * 6.6 + 0.9));
      w = par.z * (0.74 + 0.26 * bead + 0.12 * smoothstep(0.6, 0.95, y));
      ink = smoothstep(0.26, 0.12, bead);
      dark = 0.16 + par.w;
    } else if (kind == ${JAW}) {
      // A fat root, a joint, and a hook of old horn.
      float f = smoothstep(0.5, 0.56, y);
      cx = 0.1 * sin(y * 3.0) - 0.2 * y * y * y;
      w = mix(0.25 * pow(sin(clamp(y * 1.5 + 0.26, 0.0, 1.0) * 3.0), 0.5), 0.145 * pow(max(0.0, (1.0 - y) * 2.1), 0.75), f);
      ink = 0.95 * smoothstep(0.022, 0.01, abs(y - 0.53 + x * 0.12));
      // Rings round the horn, as there are on a ram's.
      ink = max(ink, f * 0.8 * step(0.42, mottle(vec2(y * 40.0, x * 9.0))) * smoothstep(0.2, 0.06, abs(fract(y * 17.0 + x * x * 14.0 + 0.2 * mottle(on * 8.0)) - 0.5)));
      tone = mix(0.12, 2.1, f); dark = mix(0.24, -0.3, f); gap = 0.075;
    } else if (kind == ${NEEDLE}) {
      // Bone, with an eye in it, and your line goes through the eye.
      float e = (1.0 - y) * len;
      w = 0.045 + 0.035 * smoothstep(0.55, 0.1, e) + 0.03 * smoothstep(0.35, 0.0, y * len);
      w *= sqrt(clamp(e / 0.07, 0.0, 1.0));
      ink = clamp((0.022 - length(vec2(x, max(0.0, abs(e - 0.2) - 0.08)))) / uPx + 0.5, 0.0, 1.0);
      tone = 0.75; dark = -0.05; gap = 0.06;
    } else {
      // Half a clothes peg: a groove for the line, a notch for the spring.
      w = 0.105 + 0.05 * smoothstep(0.0, 0.5, y) - 0.05 * smoothstep(0.035, 0.0, abs(y - 0.62) - 0.02) - 0.03 * smoothstep(0.9, 1.0, y);
      ink = smoothstep(0.014, 0.006, abs(x + 0.03 * sin(y * 5.0)) ) * step(0.7, y);
      ink = max(ink, smoothstep(0.02, 0.01, abs(abs(y - 0.62) - 0.05)));
      tone = 0.42; dark = 0.05; gap = 0.07;
    }
    w += (mottle(vec2(y * len * 5.0, x > cx ? 3.0 : 9.0) + seed) - 0.5) * 0.04;
    float v = x - cx;
    d = min(w - abs(v), min(y, 1.0 - y) * len);
    // Whittled: three faces, not a round.
    float face = v / max(w, 1e-3), side = face < -0.38 ? -0.75 : face > 0.3 ? 0.75 : 0.0;
    vec3 n = normalize(vec3(X * side, 0.8));
    c = planed(vec2(v, y * len + v * 0.5), n, abs(face), dark, tone, gap, seed + side, p, low);
    ink = max(ink, 0.7 * smoothstep(0.03, 0.01, min(abs(face + 0.38), abs(face - 0.3)) * w) * step(0.5, mottle(vec2(y * len * 6.0, side + seed))));
    c = mix(c, NIB, max(ink, contour(d, y * len, min(0.042, w * 0.4), seed)));
  }
  return vec4(c, clamp(d / uPx + 0.5, 0.0, 1.0));
}
`;
