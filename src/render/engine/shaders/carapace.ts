/** The pieces of her that are drawn whole, each in its own square: -1 to 1 across it and -1 to 1 toward her head. It uses the pen, and `lit`. */
export const CARAPACE = `
// X and Y are which way the square lies in the shaft, scale how big half of it is; par.yzw are whatever that kind needs.
vec4 carapace(vec2 q, vec2 X, vec2 Y, float scale, int kind, vec2 p, vec3 low, vec4 par){
  float r = length(q);
  float cov = clamp((0.95 - r) * scale / uPx + 0.5, 0.0, 1.0);
  if (cov <= 0.0) return vec4(0.0);
  vec2 nn = (X * q.x + Y * q.y) * 0.95;
  vec3 n = normalize(vec3(nn, sqrt(max(0.05, 1.0 - dot(nn, nn)))));
  vec2 on = q * scale;
  float ink = max(shadowed(on, 0.16, 0.9 - n.y, 1.0), contour((0.95 - r) * scale, atan(q.y, q.x) * scale, 0.07, 1.0));
  return vec4(mix(lit(vec3(0.2, 0.23, 0.23) * stain(on, r, 1.0), n, p, 0.0, 0.0) + low * 0.1, NIB, ink), cov);
}
`;
