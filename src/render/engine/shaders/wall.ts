/**
 * Painted relief, lit: the sky from above, whatever comes back up from below, the
 * lamps on it, and up to four lights from the fight. What hangs on it stirs.
 */
export const WALL_FRAGMENT = `
in vec2 uv; out vec4 o;
uniform sampler2D uTex;  // height, albedo, lamplight, cover
uniform sampler2D uTone; // red and blue against green, gloss, how firmly it is fixed
uniform vec4 uView;
uniform vec4 uTile;     // width, height, x of left edge, scroll
uniform float uMirror;
uniform float uBump;
uniform vec3 uMoon; uniform vec3 uAmb; uniform vec3 uFog; uniform vec3 uLow; uniform vec3 uWarm;
uniform vec4 uMix;      // fog amount, light scale, lamp scale, alpha
uniform vec4 uLight[4]; uniform vec3 uLightC[4];
uniform vec4 uDanger;   // x, half width, strength, top y
uniform float uTime; uniform float uRays;
uniform vec2 uTexel;
uniform float uSway;    // how far what hangs in the middle of the shaft swings
uniform float uDraught; // how far cloth and twigs stir
const vec3 LUMA = vec3(0.3, 0.6, 0.1);
void main(){
  vec2 p = uView.xy + (uv * 2.0 - 1.0) * uView.zw;
  float loose = max(0.0, 1.0 - p.x * p.x / 66.0);
  float swing = sin(p.y * 0.21 + uTime * 0.9) + 0.5 * sin(p.y * 0.47 - uTime * 1.7 + p.x * 0.3);
  float x = (p.x + uSway * loose * swing - uTile.z) * uMirror;
  vec2 t = vec2(x / uTile.x, (p.y + uTile.w) / uTile.y);
  float side = step(0.0, t.x) * step(t.x, 1.0);
  vec4 k = texture(uTone, t);

  // A draught comes up the shaft, goes along the cloth, and dies away again.
  float slack = (1.0 - k.a) * uDraught;
  float gust = 0.3 + 0.7 * smoothstep(-0.2, 0.9, sin(uTime * 0.31 + p.x * 0.09) + 0.4 * sin(uTime * 0.13 - p.y * 0.07));
  float along = p.x * 0.62 - p.y * 0.34 - uTime * 1.15;
  float lift = slack * gust;
  t += lift * vec2(sin(along) * uMirror, 0.4 * sin(along * 1.7 + 1.0)) / uTile.xy;

  vec4 s = texture(uTex, t);
  float a = s.a * side * uMix.w;
  if (a < 0.004) discard;
  vec2 e = uTexel * 1.6;
  float hx = texture(uTex, t + vec2(e.x, 0.0)).r - s.r;
  float hy = texture(uTex, t + vec2(0.0, e.y)).r - s.r;
  vec3 n = normalize(vec3((-hx * uMirror * uBump - lift * cos(along)) * 1.6, -hy * uBump * 1.6, 1.0));

  // The paint decides how light it is, and what it is made of decides the hue: neither can spoil the other.
  float tone = s.g * s.g;
  vec3 tint = vec3(k.r * 2.0, 1.0, k.b * 2.0);
  tint /= dot(tint, LUMA);
  vec3 alb = tone * tint;
  float gloss = k.g;

  float high = smoothstep(-19.0, 17.0, p.y);
  float up2 = high * high;
  float fall = 0.10 + 0.90 * up2;
  // Shafts of light coming down past whatever is above.
  vec2 src = vec2(4.0, 30.0);
  float ang = (p.x - src.x) / (src.y - p.y + 4.0);
  float ray = 0.5 + 0.5 * sin(ang * 31.0 + 1.3 + sin(uTime * 0.11) * 0.8);
  ray *= 0.55 + 0.45 * sin(ang * 13.0 - uTime * 0.05 + 0.4);
  ray = pow(clamp(ray, 0.0, 1.0), 1.7) * exp(-pow(ang * 1.9, 2.0)) * uRays;

  vec3 L = normalize(vec3(0.16, 0.80, 0.58));
  float ndl = max(0.0, dot(n, L));
  // Shadows are lit from two sides: a little sky, and what the floor below throws back.
  vec3 c = alb * mix(uLow, uAmb, clamp(0.5 + n.y * 0.75 + (high - 0.5) * 0.9, 0.0, 1.0));
  vec3 key = uMoon * fall * uMix.y * (0.62 + ray * 1.2);
  c += alb * key * (ndl * 1.05 + pow(max(0.0, n.y), 1.6) * 1.1);
  float glint = max(0.0, dot(n, vec3(0.09, 0.45, 0.888)));
  glint *= glint; glint *= glint; glint *= glint;
  c += key * gloss * glint * glint * 0.22 * (0.3 + tint * 0.7);
  for (int i = 0; i < 4; i++) {
    vec3 d = vec3(uLight[i].xy - p, 3.0);
    float r2 = dot(d, d);
    float att = uLight[i].w / (1.0 + r2 / (uLight[i].z * uLight[i].z));
    att *= att / (0.55 + att);
    float f = max(0.0, dot(n, d / sqrt(r2)));
    float g = f * f; g *= g; g *= g;
    c += uLightC[i] * att * (alb * f * 1.6 + gloss * g * 0.12);
  }
  c += s.b * s.b * uWarm * mix(vec3(1.0), tint, 0.6) * uMix.z;

  // Far things go to air: thickest down the middle, where everything happens, and thin at the edges.
  float mid = exp(-p.x * p.x / 74.0);
  vec3 air = uFog * (0.16 + 0.95 * up2 + ray * 0.85 * high) + uLow * (1.0 - high) * 0.55;
  c = mix(c, air, uMix.x * (0.66 + 0.5 * mid));

  // Her shadow of intent: the stone under her goes red before she falls.
  float dx = abs(p.x - uDanger.x) / max(uDanger.y, 0.01);
  float col = exp(-pow(dx * 1.04, 3.4)) * smoothstep(uDanger.w + 1.0, uDanger.w - 5.0, p.y) * uDanger.z;
  c += (tone * 1.5 + 0.012) * vec3(1.0, 0.115, 0.045) * col * (0.55 + ndl * 1.2);
  o = vec4(c * a, a);
}`;
