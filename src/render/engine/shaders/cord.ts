/**
 * Spun silk, near enough to touch: plies laid round each other, each with its own
 * light and shade, a soft edge, and loose hairs standing up off it. From further
 * away the plies go first and then the hairs, and what is left is a plain thread
 * of the same brightness, so that nothing it tells you is lost.
 *
 * What it is worth in color comes in as `tint` and stays readable: the floor only
 * leans on what is pale, and never on gold or red.
 */
export const CORD = `
// The hairs on one side of it. s is how far along, up how far out from its skin.
float hairs(float s, float up, float side, float w, float px){
  float cell = s * 4.3 + side * 0.31;
  float id = floor(cell);
  float h = hash(vec2(id, side * 7.0)), g = hash(vec2(id, side * 7.0 + 3.0));
  float high = w * (0.25 + 1.1 * h * h) + 0.012;
  float t = up / high;
  if (g < 0.22 || t > 1.0 || t < -0.6) return 0.0;
  t = max(t, 0.0);
  // They come away at a low angle and curl.
  float lean = (g > 0.6 ? 1.0 : -1.0) * (0.05 + 0.1 * fract(g * 7.0));
  float x = (fract(cell) - 0.5) / 4.3 - lean * (sqrt(t) - 0.5);
  float steep = lean * 0.5 / (sqrt(max(t, 0.02)) * high);
  float d = abs(x) / sqrt(1.0 + steep * steep);
  float thin = 0.0035;
  return clamp((max(thin, px * 0.5) - d) / px + 0.5, 0.0, 1.0) * min(1.0, thin / (px * 0.5) + 0.25) * (1.0 - t * 0.7);
}
// par: how much of it is light, what is left of it at the far end, where along the thread it begins, and turns to a unit. fuzz is how much has come loose.
vec4 cord(vec2 p, vec2 a, vec2 ba, float r, float d, float h, float fuzz, vec4 tint, vec4 par){
  float len = sqrt(dot(ba, ba));
  vec2 ax = len > 1e-4 ? ba / len : vec2(0.0, 1.0), no = vec2(-ax.y, ax.x);
  float along = dot(p - a, ax), side = dot(p - a, no);
  bool inside = along >= 0.0 && along <= len;
  // See-through, its pieces must not lie over each other.
  if (tint.a * par.y < 0.88 && !inside) return vec4(0.0);
  float w = max(r, uPx * 0.5), v = side / w, s = par.z + along;
  float seen = smoothstep(2.2, 5.5, 1.0 / (max(par.w, 1e-3) * uPx)) * smoothstep(0.7, 1.7, w / uPx);
  float ply = fract(s * par.w + side * par.w * 0.8) - 0.5;
  float body = w * (1.0 - 0.6 * ply * ply * seen);
  float al = clamp((body - d) / uPx + 0.5, 0.0, 1.0) * min(1.0, r / (uPx * 0.5));
  float loose = 0.0;
  if (fuzz > 0.0 && al < 1.0 && inside && uPx < 0.05) {
    float up = abs(side) - w;
    loose = hairs(s, up, side < 0.0 ? 0.0 : 1.0, w, uPx) * 0.5;
    loose = max(loose, 0.3 * exp(-max(up, 0.0) * 5.0 / w)) * fuzz * smoothstep(0.05, 0.02, uPx);
  }
  float all = al + loose * (1.0 - al);
  if (all <= 0.004) return vec4(0.0);

  float low = min(tint.r, min(tint.g, tint.b)), top = max(tint.r, max(tint.g, tint.b));
  float pale = 1.0 - smoothstep(0.3, 0.6, 1.0 - low / max(top, 1e-3));
  vec2 lay = normalize(ax + no * 0.8);
  vec2 nn = no * clamp(v, -1.0, 1.0) * 0.72 + lay * ply * 1.25 * seen;
  nn *= min(1.0, 0.97 / max(length(nn), 1e-4));
  vec3 n = vec3(nn, sqrt(1.0 - dot(nn, nn)));
  float sun = dot(n, vec3(0.16, 0.76, 0.63));
  float shade = 0.56 + 0.6 * max(sun, 0.0);
  // Where two plies meet it is dark, and warm: light comes through silk.
  float seam = smoothstep(0.24, 0.5, abs(ply)) * seen;
  float round = seen + (1.0 - seen) * smoothstep(1.0, 3.0, w / uPx);
  vec3 c = tint.rgb * mix(1.0, shade, round);
  c *= mix(vec3(1.0), mix(vec3(0.42, 0.33, 0.28), vec3(0.5, 0.3, 0.2), 1.0 - pale), seam * 0.85);
  // The filaments in a ply, when you are very near.
  float fine = clamp(1.4 - uPx * 90.0, 0.0, 1.0);
  c *= 1.0 + 0.16 * fine * seen * sin(ply * 34.0 + sin(s * 9.0) * 1.5);
  vec3 sky = uSky / max(uSky.r, max(uSky.g, uSky.b));
  c *= mix(vec3(1.0), sky, 0.18 * pale);
  c += (uSky * 0.7 + tint.rgb * 0.3) * pow(max(0.0, dot(n, vec3(0.09, 0.42, 0.9))), 26.0) * 0.3 * round * smoothstep(0.02, 0.3, top);
  c = mix(tint.rgb * 0.8, c, al / max(all, 1e-3));
  return vec4(c, all * tint.a * mix(1.0, par.y, h));
}
`;
