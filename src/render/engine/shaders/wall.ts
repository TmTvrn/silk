/**
 * Painted relief, lit: the sky from above, whatever comes back up from below, the
 * lamps on it, and up to four lights from the fight. What hangs on it stirs.
 *
 * What was made from a picture has its heights read at several sizes. Close to, they are the grain of the stone;
 * out of focus, they say what is round a place, and so how deep in shade it lies.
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
uniform vec3 uClose;    // texels to a world unit, mips to a pixel, whether it is something real
uniform float uDepth;   // how far it slides past itself
uniform float uSway;    // how far what hangs in the middle of the shaft swings
uniform float uDraught; // how far cloth and twigs stir
uniform vec4 uTurn;     // where a loose piece turns, and the cosine and sine of how far round it is
uniform float uOnce;    // whether there is only one of it, or it goes on up the shaft for ever
const vec3 LUMA = vec3(0.3, 0.6, 0.1);
// The face of the wall, and all that stands on it, keeps still: she climbs by it. And how far off your eye is.
const float FACE = 0.36; const float EYE = 34.0;
// How high things stand round a place, out of focus by so many world units.
float among(vec2 t, float size){ return textureLod(uTex, t, max(uClose.y, log2(size * uClose.x))).r; }
void main(){
  vec2 p = uView.xy + (uv * 2.0 - 1.0) * uView.zw;
  float loose = max(0.0, 1.0 - p.x * p.x / 66.0);
  float swing = sin(p.y * 0.21 + uTime * 0.9) + 0.5 * sin(p.y * 0.47 - uTime * 1.7 + p.x * 0.3);
  // From the picture's own directions to the world's: multiplied from the other side, back again.
  mat2 turn = mat2(uTurn.z, uTurn.w, -uTurn.w, uTurn.z);
  vec2 q = (p - uTurn.xy) * turn;
  float x = (q.x + uSway * loose * swing - uTile.z) * uMirror;
  vec2 t = vec2(x / uTile.x, (q.y + uTile.w) / uTile.y);
  float side = step(0.0, t.x) * step(t.x, 1.0) * max(1.0 - uOnce, step(0.0, t.y) * step(t.y, 1.0));
  if (uDepth > 0.0) {
    // Rooms and corridors go back into the wall, and show another side of themselves as you pass. Read out of focus,
    // so that a grille goes along with the dark behind it, and is not bent by every hole in it.
    vec2 past = (p - uView.xy) * vec2(uMirror, 1.0) * uDepth / (EYE * uTile.xy);
    t += past * max(0.0, FACE - among(t, 0.7));
  }
  // By number, because the edges of what has just been moved would throw the card's own reckoning out.
  vec4 k = textureLod(uTone, t, max(0.0, uClose.y - 1.0));

  // A draught comes up the shaft, goes along the cloth, and dies away again.
  float slack = (1.0 - k.a) * uDraught;
  float gust = 0.3 + 0.7 * smoothstep(-0.2, 0.9, sin(uTime * 0.31 + p.x * 0.09) + 0.4 * sin(uTime * 0.13 - p.y * 0.07));
  float along = p.x * 0.62 - p.y * 0.34 - uTime * 1.15;
  float lift = slack * gust;
  t += lift * vec2(sin(along) * uMirror, 0.4 * sin(along * 1.7 + 1.0)) / uTile.xy;

  vec4 s = textureLod(uTex, t, uClose.y);
  float a = s.a * side * uMix.w;
  // A loose piece keeps the light off what is close behind it.
  float shaded = 0.0;
  if (uOnce > 0.0) {
    vec2 off = (vec2(0.11, -0.19) * turn) * vec2(uMirror, 1.0) / uTile.xy;
    // Not past the edge of its picture, or whatever comes near the edge would throw a shade without end.
    vec2 from = t - off;
    vec2 in0 = smoothstep(0.0, 0.03, from) * smoothstep(0.0, 0.03, 1.0 - from);
    shaded = textureLod(uTex, from, max(uClose.y, log2(0.16 * uClose.x))).a * 0.5 * uMix.w * (1.0 - a) * in0.x * in0.y;
  }
  if (a + shaded < 0.004) discard;
  float real = uClose.z;
  vec2 unit = 1.0 / uTile.xy;
  const float STEP = 0.053;
  vec2 lean;
  float shut = 1.0; float open = 1.0;
  if (real > 0.0) {
    // Its shape and its grain, but steep places are not let run away with it.
    vec2 e = unit * 1.3 * max(1.0, exp2(uClose.y)) / uClose.x;
    lean = vec2(
      textureLod(uTex, t + vec2(e.x, 0.0), uClose.y).r - textureLod(uTex, t - vec2(e.x, 0.0), uClose.y).r,
      textureLod(uTex, t + vec2(0.0, e.y), uClose.y).r - textureLod(uTex, t - vec2(0.0, e.y), uClose.y).r) * STEP * 0.6 / (e * uTile.xy);
    lean /= 1.0 + length(lean) * 2.2;
    // Shade: how far down a place is among what is round it, and what stands over it between it and the sky.
    float deep = max(0.0, among(t, 0.34) - s.r) + max(0.0, among(t, 0.9) - s.r) * 0.6;
    shut = 1.0 / (1.0 + deep * 3.4);
    vec2 up = (vec2(0.0, 1.0) * turn) * vec2(uMirror, 1.0) * unit;
    float over = max(max(0.0, among(t + 0.2 * up, 0.1) - s.r - 0.03), (among(t + 0.62 * up, 0.3) - s.r - 0.06) * 0.9);
    open = 1.0 / (1.0 + over * 5.0);
  } else lean = vec2(textureLod(uTex, t + vec2(STEP * unit.x, 0.0), uClose.y).r, textureLod(uTex, t + vec2(0.0, STEP * unit.y), uClose.y).r) - s.r;
  lean = turn * vec2(lean.x * uMirror, lean.y);
  vec3 n = normalize(vec3((-lean.x * uBump - lift * cos(along)) * 1.6, -lean.y * uBump * 1.6, 1.0));

  // The paint decides how light it is, and what it is made of decides the hue: neither can spoil the other.
  float tone = s.g * s.g;
  vec3 tint = vec3(k.r * 2.0, 1.0, k.b * 2.0);
  // Real stone is allowed more of its own colour, or one lamp would make one thing of it all.
  if (real > 0.0) tint = pow(max(tint, 0.02), vec3(1.5));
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
  vec3 c = alb * mix(uLow, uAmb, clamp(0.5 + n.y * 0.75 + (high - 0.5) * 0.9, 0.0, 1.0)) * shut;
  vec3 key = mix(uMoon, vec3(dot(uMoon, LUMA)), 0.22 * real) * fall * uMix.y * (0.62 + ray * 1.2) * open * mix(1.0, shut, 0.5);
  c += alb * key * (ndl * 1.05 + pow(max(0.0, n.y), 1.6) * 1.1);
  float glint = max(0.0, dot(n, vec3(0.09, 0.45, 0.888)));
  glint *= glint; glint *= glint; glint *= glint;
  c += key * gloss * glint * glint * 0.22 * (0.3 + tint * 0.7);
  for (int i = 0; i < 4; i++) {
    vec3 d = vec3(uLight[i].xy - p, 3.0);
    float r2 = dot(d, d);
    float att = uLight[i].w / (1.0 + r2 / (uLight[i].z * uLight[i].z));
    att *= att / (0.55 + att);
    vec3 to = d / sqrt(r2);
    float f = max(0.0, dot(n, to));
    float g = f * f; g *= g; g *= g;
    float shine = g * 0.12;
    if (real > 0.0 && att > 0.01) {
      // It throws a short shadow away from the light, and what is polished has a spark in it that goes where the light goes.
      float before = among(t + (to.xy * turn) * vec2(uMirror, 1.0) * 0.22 * unit, 0.12) - s.r - 0.03;
      f *= 1.0 / (1.0 + max(0.0, before) * 5.0);
      float h = max(0.0, dot(n, normalize(to + vec3(0.0, 0.0, 1.0))));
      shine = pow(h, 10.0 + 60.0 * gloss) * (0.1 + 0.5 * gloss);
    }
    c += uLightC[i] * att * mix(1.0, shut, 0.6) * (alb * f * 1.6 + gloss * shine * (0.4 + tint * 0.6));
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
  o = vec4(c * a, a + shaded);
}`;
