/** The spool: a cage of ribs, and dirty silk wound on it by hand. It uses the pen, and `lit`. */
export const SPOOL = `
// One pass of thread laid round the spool, in bands of about n, or no more than most. y counts threads across it and x goes round.
// Gives how much of it is here, the ink on it, how pale this thread is, and the shadow it drops on the pass below.
vec4 laid(float y, float x, float n, float have, float most, float dark, float seed, float px){
  y += (mottle(vec2(x * 0.9 + seed, y * 0.13)) - 0.5) * 3.4;
  float id = floor(y / n), t = y - id * n;
  float lo = 0.5 + n * 0.16 * hash(vec2(id, seed)), hi = min(lo + most, n - 0.4 - n * 0.2 * hash(vec2(id, seed + 1.0)));
  float in1 = min(t - lo, hi - t), here = step(hash(vec2(id, seed + 2.0)), have);
  float cov = clamp(in1 / px + 0.5, 0.0, 1.0) * here;
  float i = floor(t - lo) + id * n;
  float g = 0.5 - abs(fract(t - lo) - 0.5);
  // The line between one thread and the next: here and there it is not drawn, and in the dark it runs together.
  float w = 0.27 * smoothstep(0.2, 0.75, mottle(vec2(x * 1.9 + i * 5.3, i))) + 0.24 * dark * hash(vec2(i, 5.0)) + 0.02;
  float line = clamp((w - g) / px + 0.5, 0.0, 1.0) * min(1.0, w / (px * 0.5));
  line = mix(min(0.8, w * 1.5), line, clamp(1.7 - px * 2.6, 0.0, 1.0));
  float edge = clamp((0.13 + 0.24 * mottle(vec2(x * 1.7, id + seed)) - in1) / px + 0.5, 0.0, 1.0);
  return vec4(cov, max(line, edge), 0.7 + 0.42 * hash(vec2(i, seed)), here * (1.0 - cov) * exp(-max(0.0, -in1) * 1.1));
}

float spindle(float u){ return pow(clamp(u, 0.0, 1.0), 0.66) * pow(clamp(1.0 - u, 0.0, 1.0), 0.60) * 1.90; }

// How much silk is left at this place. It comes off a lay at a time.
float silkLeft(float u, float th, float wear){
  float rag = 0.012 * sin(th * 9.0) + 0.022 * (mottle(vec2(th * 2.6, floor(u * 34.0))) - 0.5);
  float lay = u * 5.0 + 0.3 * sin(th + 0.6) + 0.1 * sin(th * 3.0) + rag * 6.0;
  float cell = floor(lay);
  float keep0 = smoothstep(wear - 0.03, wear + 0.03, hash(vec2(cell, 3.0)));
  float keep1 = smoothstep(wear - 0.03, wear + 0.03, hash(vec2(cell + 1.0, 3.0)));
  return smoothstep(0.12, 0.135, u + rag) * smoothstep(0.9, 0.885, u + rag) * mix(keep0, keep1, smoothstep(0.92, 0.95, fract(lay)));
}

vec4 spool(vec2 p, vec2 a, vec2 ba, float r, vec3 tint, vec4 par){
  float len = sqrt(max(dot(ba, ba), 1e-6));
  vec2 ax = ba / len, no = vec2(-ax.y, ax.x);
  float u = dot(p - a, ax) / len;      // 0 at the waist, 1 at the tip
  float v = dot(p - a, no);
  if (u <= 0.0 || u >= 1.0) return vec4(0.0);
  float spin = par.x, gold = par.y, wear = par.z, tens = par.w;
  // Hers, or one of the little ones: fewer threads on those, and a finer nib.
  bool big = r > 1.2;
  float more = big ? 1.0 : max(1.0, floor(len / 1.3)); // a shuttle's is long and thin
  float N = big ? 33.0 : 13.0 * more, nib = big ? 1.0 : 0.42;
  vec2 size = big ? vec2(1.75, 4.6) : vec2(0.35, more);
  float prof = spindle(u), side = v > 0.0 ? 1.0 : -1.0;

  // Where the outline is, the silk is seen edge on: thick here, thin there, and it changes as she turns.
  float rim = spin + side * 1.5708;
  float lump = (mottle(vec2(u * 7.0, rim * 1.3)) - 0.5) * 0.15 + (mottle(vec2(u * 21.0, rim * 1.9 + 7.0)) - 0.5) * 0.09;
  float rs = r * prof * (1.0 + lump) + 0.03 * nib * abs(sin(u * N * 3.1416 + side));
  float rc = r * prof * 0.84;

  float s = clamp(v / max(rs, 1e-3), -1.0, 1.0);
  float ang = asin(s), th = ang + spin; // it turns about its own length
  float wound = silkLeft(u, th, wear) * clamp((rs - abs(v)) / uPx + 0.5, 0.0, 1.0);
  float cov = 0.0;
  vec3 c = NIB;
  // A small light in the middle of it while your line is tight; the whole of it alight when she can be hurt.
  float lamp = exp(-(u - 0.52) * (u - 0.52) * 14.0);
  vec3 warm = mix(vec3(1.0, 0.78, 0.46) * 0.2 * tens * lamp * lamp, vec3(1.0, 0.42, 0.07) * 2.0 * (0.25 + 0.75 * lamp), gold);

  if (wound < 1.0 && abs(v) < rc + uPx) {
    // What it is wound on: ribs, hooped like a petticoat, and nothing in between.
    float sc = clamp(v / max(rc, 1e-3), -1.0, 1.0), ac = asin(sc), tc = ac + spin;
    cov = clamp((rc - abs(v)) / uPx + 0.5, 0.0, 1.0);
    float face = max(0.05, cos(ac)), wide = rc * face / 1.75;
    float k = tc * 1.75, off = abs(fract(k) - 0.5) * wide, id = floor(k);
    float bone = (0.21 + 0.05 * hash(vec2(id, 2.0)) + 0.05 * (mottle(vec2(u * 9.0, id)) - 0.5)) * wide;
    float hoop = abs(fract(u * 4.0 + 0.03 * sin(tc * 2.0) + 0.1) - 0.5) * len / 4.0;
    float band = big ? 0.085 : 0.04;
    float rib = clamp((bone - off) / uPx + 0.5, 0.0, 1.0), ring = clamp((band - hoop) / uPx + 0.5, 0.0, 1.0);
    vec3 n = normalize(vec3(no * sc * 0.9 + ax * (u - 0.5) * 0.7, max(0.2, cos(ac))));
    float up = dot(n, vec3(-0.36, 0.78, 0.52));
    vec2 on = vec2(u * size.y, tc * size.x);
    float dark = clamp(0.8 - up * 0.75 + (mottle(on * 1.7) - 0.5) * 0.5, 0.0, 1.0);
    float ink = shadowed(on, 0.13 * nib, dark, 4.0);
    ink = max(ink, clamp((0.035 * nib - min(abs(bone - off), rib > 0.5 ? 9.0 : abs(band - hoop))) / uPx + 0.5, 0.0, 1.0));
    ink = max(ink, contour(rc - abs(v), u * size.y, 0.05 * nib, 6.0));
    vec3 wood = soot(lit(vec3(0.3, 0.31, 0.32) * stain(on, 0.0, 3.0), n, p, 0.0, 0.0));
    // Through the gaps, the far side of it, going the other way.
    float back = (3.1416 - ac + spin) * 1.75;
    float far = clamp((0.15 * wide - abs(fract(back) - 0.5) * wide) / uPx + 0.5, 0.0, 1.0);
    vec3 hollow = mix(NIB + warm * pow(face, 3.0) * (1.0 - 0.75 * hatch(on.yx, 0.17 * nib, 0.42, 9.0)), NIB + wood * 0.13, far * 0.8);
    c = mix(hollow, mix(wood, NIB, ink * 0.95), max(rib, ring));
    // The last of the silk hangs over the edge of what has gone, and keeps the light off.
    float eave = max(silkLeft(u + 0.035, th, wear), silkLeft(u - 0.02, th, wear));
    c = mix(c, NIB, eave * 0.65);
  }

  if (wound > 0.0) {
    float face = sqrt(max(0.03, 1.0 - s * s));
    vec3 n = normalize(vec3(no * s * 0.95 + ax * (u - 0.5) * 1.25, face));
    float up = dot(n, vec3(-0.5, 0.62, 0.6));
    vec2 on = vec2(th * size.x, u * size.y);
    float blot = mottle(vec2(th * 1.1 + 3.0, u * 4.6)), blot2 = mottle(vec2(th * 2.7, u * 11.0 + 5.0));
    float dark = 0.58 - up * 0.86 + (blot - 0.5) * 0.4;
    dark += 0.7 * smoothstep(0.27, 0.12, u) + 0.55 * smoothstep(0.82, 0.93, u) + 0.3 * smoothstep(0.8, 1.0, abs(s)) + 0.35 * smoothstep(0.35, 0.95, dot(no, vec2(0.92, -0.38)) * s);
    dark = clamp(dark, 0.0, 1.1);
    // Three passes, each at its own slant, and each over the last; then a few thick threads by themselves, to hold it.
    float ink = 1.0, pale = 0.7, gap = 1.0;
    for (int i = 0; i < 4; i++) {
      vec4 way = i == 0 ? vec4(0.9, 9.0, 1.0, 9.0) : i == 1 ? vec4(5.2, 7.0, 0.55, 9.0) : i == 2 ? vec4(-7.4, 5.0, 0.42, 9.0) : vec4(6.6, 9.0, 0.62, 1.0);
      float fat = i == 3 ? 0.62 : 1.0;
      float px = uPx * fat * length(vec2(N / len, way.x / (rs * face)));
      vec4 t = laid((u * N + th * way.x) * fat, th, way.y, way.z, way.w, clamp(dark, 0.0, 1.0), 11.0 + float(i) * 6.0, px);
      ink = mix(max(ink, t.w * (i == 3 ? 0.95 : 0.72)), t.y, t.x);
      gap = mix(gap, t.y * (i < 2 ? 1.0 : 0.12), t.x); // the last on are black against the light
      pale = mix(pale, i == 3 ? 1.35 : t.z + 0.1 * float(i), t.x);
    }
    // A knot, where a thread broke and she tied it.
    vec2 kc = vec2(th * 1.15, u * 6.0 * more), ki = floor(kc);
    if (hash(ki + 0.5) > 0.6) {
      vec2 at = ki + 0.3 + 0.4 * vec2(hash(ki + 3.0), hash(ki + 8.0));
      vec2 e = (kc - at) * vec2(size.x / 1.15 * face, size.y / 6.0 / more) / nib;
      float d = length(e * vec2(0.8, 1.15)) - 0.075;
      float tail = abs(e.y + 0.9 * e.x + 0.5 * sin(e.x * 9.0) * 0.2) - 0.02;
      tail = max(tail, abs(e.x - 0.02) - 0.26);
      d = min(d, tail);
      float ep = uPx / nib;
      ink = mix(max(ink, clamp((0.045 - d) / ep + 0.5, 0.0, 1.0)), 0.0, clamp(-d / ep + 0.5, 0.0, 1.0));
      pale = mix(pale, 1.2, clamp(-d / ep + 0.5, 0.0, 1.0));
    }
    float strokes = shadowed(vec2(on.y * 0.8 + on.x * 0.6, on.x * 0.8 - on.y * 0.6), 0.15 * nib, dark * 0.95, 8.0);
    // Bone, gone cold and grey in the shade of itself, and tea where it was wet once and dried with an edge.
    vec3 silk = mix(tint * vec3(1.55, 1.36, 1.2), tint * vec3(0.5, 0.58, 0.64), smoothstep(0.2, 0.85, dark + (blot2 - 0.5) * 0.5));
    float wet = smoothstep(0.5, 0.62, blot * 0.7 + blot2 * 0.3);
    float tide = wet * (1.0 - smoothstep(0.62, 0.7, blot * 0.7 + blot2 * 0.3));
    silk *= mix(vec3(1.0), vec3(0.74, 0.62, 0.47), wet * 0.62 + tide * 0.38);
    silk *= pale * stain(on, abs(s), 2.0);
    vec3 w = lit(silk, n, p, 0.0, 0.0);
    float edge = contour(rs - abs(v), u * size.y, 0.07 * nib, 1.0);
    float cut = 1.0 - smoothstep(0.5, 0.9, silkLeft(u + 0.008, th, wear) * silkLeft(u - 0.008, th, wear));
    w = mix(w, NIB, max(max(ink, strokes), max(edge, cut)) * 0.94);
    // Light held inside the winding: it comes out between the threads, and a little through them.
    float core = pow(face, mix(3.6, 1.7, gold));
    w *= 1.0 - 0.78 * gold * core; // against the light
    w += warm * core * mix(0.13, 0.95 - 0.6 * hatch(on, 0.16 * nib, 0.6, 9.0), gap) * (1.0 - 0.55 * strokes);
    c = mix(c, w, wound);
    cov = max(cov, wound);
  }

  // Slack: a thread that has lifted off, seen against the wall.
  float over = abs(v) - r * prof;
  if (cov < 1.0) {
    float al = 0.0, core = 0.0;
    for (int i = 0; i < 2; i++) {
      float f = float(i), many = (5.0 + f * 3.0) * more;
      float k = u * many + f * 0.4 + side * 0.23, id = floor(k), x = fract(k);
      float turn = rim * 0.8 + hash(vec2(id, 20.0 + f));
      float high = (hash(vec2(id + side * 9.0, floor(turn) + f)) - 0.35) * sin(fract(turn) * 3.1416) * (big ? 0.62 : 0.16);
      float arc = high * sin(3.1416 * pow(x, 0.75));
      float slope = high * 3.1416 * cos(3.1416 * x) * many / len;
      float d = abs(over - arc) / sqrt(1.0 + slope * slope);
      float on = step(0.02, high) * silkLeft(max(0.0, id - f * 0.4 - side * 0.23) / many, rim, wear) * silkLeft((id + 1.0 - f * 0.4 - side * 0.23) / many, rim, wear);
      core = max(core, on * clamp((0.026 * nib - d) / uPx + 0.5, 0.0, 1.0));
      al = max(al, on * clamp((0.058 * nib - d) / uPx + 0.5, 0.0, 1.0));
    }
    vec3 loose = mix(NIB, lit(tint * 0.85, vec3(0.0, 0.6, 0.8), p, 0.0, 0.0), core);
    c = mix(loose, c, cov / max(1e-3, max(cov, al)));
    cov = max(cov, al);
  }
  return vec4(c, cov);
}
`;
