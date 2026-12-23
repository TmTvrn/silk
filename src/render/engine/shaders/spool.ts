/** The spool: a wound spindle of silk. It uses the pen, and `lit`. */
export const SPOOL = `
vec4 spool(vec2 p, vec2 a, vec2 ba, float r, vec3 tint, vec4 par){
  float len = sqrt(max(dot(ba, ba), 1e-6));
  vec2 ax = ba / len, no = vec2(-ax.y, ax.x);
  float u = dot(p - a, ax) / len;      // 0 at the waist, 1 at the tip
  float v = dot(p - a, no);
  float prof = pow(clamp(u, 0.0, 1.0), 0.66) * pow(clamp(1.0 - u, 0.0, 1.0), 0.60) * 1.90;
  float rr = r * prof;
  float cov = clamp((rr - abs(v)) / uPx + 0.5, 0.0, 1.0) * step(0.0, u) * step(u, 1.0);
  if (cov <= 0.0) return vec4(0.0);
  float s = clamp(v / max(rr, 1e-3), -1.0, 1.0);
  float ang = asin(s);
  float spin = par.x, gold = par.y, wear = par.z, tens = par.w;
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
  vec3 silk = mix(vec3(0.17, 0.145, 0.135), tint * 0.92, fine);
  silk *= 1.0 - 0.42 * smoothstep(0.35, 0.95, sin(th * 2.0 + u * 2.2)); // uneven, so you can see it turn
  vec3 alb = mix(vec3(0.018, 0.016, 0.024), silk, wound);
  vec3 c = lit(alb, n3, p, mix(0.9, 0.35, wound), mix(0.5, 0.05, wound));
  // Light held inside the winding.
  float core = pow(max(0.0, cos(ang)), 1.6) * wound;
  c += mix(vec3(0.9, 0.8, 0.66) * 0.05, vec3(1.0, 0.56, 0.16) * 0.9, gold) * core * (0.45 + 0.75 * (1.0 - fine)) ;
  c += vec3(1.0, 0.72, 0.36) * tens * core * fine * 0.12;
  return vec4(c, cov);
}
`;
