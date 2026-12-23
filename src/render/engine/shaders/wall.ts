/** Painted relief, lit: moonlight from above, the lamps on it, and up to four lights from the fight. */
export const WALL_FRAGMENT = `
in vec2 uv; out vec4 o;
uniform sampler2D uTex;
uniform vec4 uView;
uniform vec4 uTile;     // width, height, x of left edge, scroll
uniform float uMirror;
uniform float uBump;
uniform vec3 uMoon; uniform vec3 uAmb; uniform vec3 uFog; uniform vec3 uWarm;
uniform vec4 uMix;      // fog amount, light scale, lamp scale, alpha
uniform vec4 uLight[4]; uniform vec3 uLightC[4];
uniform vec4 uDanger;   // x, half width, strength, top y
uniform float uTime; uniform float uRays;
uniform vec2 uTexel;
uniform float uSway;    // how far what hangs in the middle of the shaft swings
void main(){
  vec2 p = uView.xy + (uv * 2.0 - 1.0) * uView.zw;
  float loose = max(0.0, 1.0 - p.x * p.x / 66.0);
  float swing = sin(p.y * 0.21 + uTime * 0.9) + 0.5 * sin(p.y * 0.47 - uTime * 1.7 + p.x * 0.3);
  float x = (p.x + uSway * loose * swing - uTile.z) * uMirror;
  vec2 t = vec2(x / uTile.x, (p.y + uTile.w) / uTile.y);
  float side = step(0.0, t.x) * step(t.x, 1.0);
  vec4 s = texture(uTex, t);
  float a = s.a * side * uMix.w;
  if (a < 0.004) discard;
  vec2 e = uTexel * 1.25;
  float hx = texture(uTex, t + vec2(e.x, 0.0)).r - texture(uTex, t - vec2(e.x, 0.0)).r;
  float hy = texture(uTex, t + vec2(0.0, e.y)).r - texture(uTex, t - vec2(0.0, e.y)).r;
  vec3 n = normalize(vec3(-hx * uMirror * uBump, -hy * uBump, 1.0));
  float alb = s.g * s.g;

  float high = smoothstep(-19.0, 17.0, p.y);
  float fall = 0.10 + 0.90 * high * high;
  // Shafts of light coming down past whatever is above.
  vec2 src = vec2(4.0, 30.0);
  float ang = (p.x - src.x) / (src.y - p.y + 4.0);
  float ray = 0.5 + 0.5 * sin(ang * 31.0 + 1.3 + sin(uTime * 0.11) * 0.8);
  ray *= 0.55 + 0.45 * sin(ang * 13.0 - uTime * 0.05 + 0.4);
  ray = pow(clamp(ray, 0.0, 1.0), 1.7) * exp(-pow(ang * 1.9, 2.0));

  vec3 L = normalize(vec3(0.16, 0.80, 0.58));
  float ndl = max(0.0, dot(n, L));
  vec3 c = alb * uAmb;
  c += alb * uMoon * fall * uMix.y * (ndl * 1.05 + pow(max(0.0, n.y), 1.6) * 1.1) * (0.62 + ray * uRays * 1.2);
  for (int i = 0; i < 4; i++) {
    vec3 d = vec3(uLight[i].xy - p, 3.0);
    float r2 = dot(d, d);
    float att = uLight[i].w / (1.0 + r2 / (uLight[i].z * uLight[i].z));
    att *= att / (0.55 + att);
    c += alb * uLightC[i] * att * max(0.0, dot(n, d / sqrt(r2))) * 1.6;
  }
  // Her shadow of intent: the stone under her goes red before she falls.
  float dx = abs(p.x - uDanger.x) / max(uDanger.y, 0.01);
  float col = exp(-pow(dx * 1.04, 3.4)) * smoothstep(uDanger.w + 1.0, uDanger.w - 5.0, p.y) * uDanger.z;
  c += (alb * 1.5 + 0.012) * vec3(1.0, 0.115, 0.045) * col * (0.55 + ndl * 1.2);
  c += s.b * s.b * uWarm * uMix.z;
  c = mix(c, uFog * (0.16 + 0.95 * high * high + ray * uRays * 0.85 * high), uMix.x);
  o = vec4(c * a, a);
}`;
