/** Her limbs, and whatever else of her is a rounded link. It uses the pen, and `lit`. */
export const SHELL = `
// Her shell. A stain of cold grey where the light from above gets to it, and pen strokes round the form for the
// rest, closer and closer until they are black; and a line round it all. tone is how much of it is left pale.
vec4 shell(vec2 p, vec2 a, vec2 ba, vec2 q, float r, float d, float tone, vec3 low, vec4 par){
  float l = max(sqrt(dot(ba, ba)), 1e-3);
  vec2 t = dot(ba, ba) > 1e-6 ? ba / l : vec2(0.0, 1.0), no = vec2(-t.y, t.x);
  float s = dot(p - a, t), v = dot(p - a, no);
  bool link = par.z > 0.0;
  float at = s + par.w, seed = link ? 1.0 : 2.0;
  // The hand that drew the edge was not quite steady.
  float shake = (mottle(vec2(at * 2.3, v > 0.0 ? 3.0 : 11.0)) - 0.5) * min(0.09, r * 0.24);
  float R = r + shake;
  vec2 nn = link ? no * clamp(v / max(R, 1e-4), -1.0, 1.0) : q / max(R, 1e-4);
  float in1 = length(nn);
  nn *= min(1.0, 0.995 / max(in1, 1e-4));
  vec3 n = vec3(nn, sqrt(max(0.0, 1.0 - dot(nn, nn))));
  float cov = clamp((R - d) / uPx + 0.5, 0.0, 1.0);
  float up = dot(n, vec3(-0.36, 0.78, 0.52));
  // Round the form: the strokes go over it, not up it.
  vec2 on = link ? vec2(v, at + 0.35 * v * v / max(r, 0.05)) : vec2(v, s);
  float gap = clamp(r * 0.36, 0.1, 0.2);
  float dark = clamp(0.92 - up * 0.95 + (mottle(on * 1.3 + 4.0) - 0.5) * 0.4 - tone * 0.32, 0.0, 1.1);
  float ink = shadowed(on, gap, dark, seed);
  ink = max(ink, contour(R * (1.0 - in1), at, clamp(r * 0.2, 0.03, 0.085), seed));
  vec3 alb = mix(vec3(0.035, 0.04, 0.055), vec3(0.3, 0.35, 0.35) * (0.35 + tone), smoothstep(0.1, 0.95, up)) * stain(on, in1, seed);
  vec3 c = lit(alb, n, p, par.x * 0.1, par.y * 0.12);
  c += low * smoothstep(0.55, 0.9, in1) * smoothstep(0.1, 0.9, -dot(nn, vec2(-0.42, 0.91))) * 0.8;
  c = mix(c, NIB, ink * 0.94);
  float al = cov;
  float e = abs(v) - r;
  if (link && cov < 1.0 && e < par.z && s > 0.0 && s < l) {
    // Hair, lying toward the foot.
    float k = (at - max(e, 0.0) * 0.9) / 0.12, id = floor(k);
    float len = par.z * (0.3 + 0.7 * hash(vec2(id, v > 0.0 ? 3.0 : 7.0)));
    float w = 0.02 * max(0.0, 1.0 - max(e, 0.0) / len);
    float fine = max(w, uPx * 0.5);
    float hair = clamp((fine - abs(fract(k) - 0.5) * 0.12) / uPx + 0.5, 0.0, 1.0) * min(1.0, w / (uPx * 0.5));
    c = mix(NIB, c, cov);
    al = max(cov, hair);
  }
  return vec4(c, al);
}
`;
