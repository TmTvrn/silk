/**
 * A steel nib, a bottle of ink and a saucer of dirty water. Whatever is drawn with
 * these looks as if it had been drawn: the line is never the same weight twice, the
 * shadow is made of strokes, and the colour is a stain with the paper coming through.
 * It goes after `uPx` and `hash` in a fragment shader.
 *
 * Everything takes a place on the thing itself, never on the screen, so that the
 * drawing goes with her when she moves.
 */
export const PEN = `
const vec3 NIB = vec3(0.0035, 0.0035, 0.006); // the ink, dry

// Her wash is a dirty grey. It takes how bright the floor is, and only some of the colour.
vec3 soot(vec3 c){ return mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, 0.5) * vec3(0.98, 1.0, 1.03); }

float mottle(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// One pass of strokes. They run along x, gap apart, each its own length and weight, and swell in the middle as a
// nib does. dark, 0 to 1, is how much of the paper they cover. Too far off to count, they are a grey.
float hatch(vec2 q, float gap, float dark, float seed){
  if (dark <= 0.0) return 0.0;
  q.y += (mottle(q * vec2(0.55, 0.3) / gap * 0.4 + seed * 7.3) - 0.5) * gap * 1.5;
  float row = floor(q.y / gap), y = abs(fract(q.y / gap) - 0.5);
  float own = hash(vec2(row, seed));
  float x = q.x / (gap * (6.0 + 6.0 * own)) + own * 7.0;
  float press = pow(sin(fract(x) * 3.14159), 0.4);
  float w = 0.5 * dark * press * (0.55 + 0.75 * hash(vec2(row, floor(x) + seed)));
  float px = uPx / gap;
  float ink = clamp((w - y) / px + 0.5, 0.0, 1.0) * min(1.0, w / (px * 0.5));
  return mix(dark * 0.72, ink, clamp(0.55 / px - 0.7, 0.0, 1.0));
}

// Shadow, as it is built up: nothing in the light, then one pass, then another laid across it, then nearly black.
float shadowed(vec2 q, float gap, float dark, float seed){
  float one = hatch(q, gap, smoothstep(0.12, 0.8, dark) * 0.8, seed);
  vec2 r = vec2(q.x * 0.8 + q.y * 0.6, q.y * 0.8 - q.x * 0.6);
  float two = hatch(r, gap * 1.1, smoothstep(0.5, 1.0, dark) * 0.85, seed + 3.0);
  return max(max(one, two), smoothstep(0.86, 1.06, dark) * 0.9);
}

// How strong a stain is at q: it settles in the hollows of the paper, and dries darker at its edge. in1 is 0 in the middle and 1 there.
float stain(vec2 q, float in1, float seed){
  float pool = mottle(q * 0.9 + seed) * 0.65 + mottle(q * 2.7 - seed) * 0.35;
  float grain = mottle(q * 17.0) * 0.6 + hash(floor(q * 34.0)) * 0.4;
  return (0.62 + 0.7 * pool) * (0.86 + 0.28 * grain) * (1.0 - 0.28 * smoothstep(0.7, 0.95, in1));
}

// A contour: how much ink there is this far in from the edge of the thing. at is how far along the edge.
float contour(float into, float at, float w, float seed){
  float weight = w * (0.55 + 0.9 * mottle(vec2(at * 1.6, seed)));
  float line = clamp((weight - into) / uPx + 0.5, 0.0, 1.0);
  // Gone over again, not quite in the same place, and not all the way.
  float again = w * (1.5 + 1.5 * mottle(vec2(at * 0.9 + 9.0, seed)));
  float thin = max(w * 0.13, uPx * 0.5);
  float second = clamp((thin - abs(into - again)) / uPx + 0.5, 0.0, 1.0) * smoothstep(0.42, 0.56, mottle(vec2(at * 0.7, seed + 5.0)));
  return max(line, second * 0.75);
}
`;
