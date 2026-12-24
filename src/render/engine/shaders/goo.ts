/** The outline of a splat of slime. The drawn one (shapes.ts) is the same shape: change them together. */
export const GOO = `
float gooHash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float gooMin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float gooArm(vec2 p, vec2 a, vec2 b, float r0, float r1){
  vec2 d = b - a;
  float h = clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return length(p - a - d * h) - mix(r0, r1, sqrt(h));
}
// A heavy middle, arms thrown out all round it, and runs that lengthen as it ages. +x is into the shaft.
float goo(vec2 p, float seed, float age, float grow){
  p.x += 0.22;
  float d = length(p * vec2(1.12, 0.82)) - 0.6 * grow;
  for (int i = 0; i < 9; i++) {
    float f = float(i), u = gooHash(vec2(seed, f)), v = gooHash(vec2(seed, f + 40.0));
    float an = (f + 0.7 * u) * 0.698;
    vec2 e = vec2(cos(an) * 0.85, sin(an) * 1.25) * mix(0.62, 1.3, v) * grow;
    d = gooMin(d, gooArm(p, e * 0.25, e, 0.3, 0.05), 0.3);
    d = gooMin(d, length(p - e) - mix(0.05, 0.15, u) * grow, 0.12);
    if (e.y < 0.25 && v > 0.3) {
      float len = (0.25 + 1.1 * u) * min(1.0, age * 0.4 + 0.1) * grow;
      d = gooMin(d, gooArm(p, e, e - vec2(0.0, len), 0.07, 0.03), 0.1);
      d = gooMin(d, length(p - e + vec2(0.0, len)) - 0.075 * grow, 0.08);
    }
  }
  return d;
}`;
