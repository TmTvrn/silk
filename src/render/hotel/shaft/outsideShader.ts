/** The night outside, and the torn edge that you see it through. */

/** The most holes there can be in one picture. */
export const OUTSIDE_MOST = 10;

export const OUTSIDE_FRAGMENT = `
in vec2 uv; out vec4 o;
uniform vec4 uView;
uniform vec3 uHoles[${OUTSIDE_MOST}]; // which side, and from what height to what height
uniform int uCount;
uniform float uTime;
uniform float uUp;   // how far up the building the picture has got
uniform vec3 uSky; uniform vec3 uLow;
uniform vec4 uSign;  // a lit letter: x, y, half its height, whether there is one

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cloud(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }

const float BRICK = 0.62; // a course
const float FACE = 9.75;  // where the wall was

/** A row of roofs against whatever is behind them: how much of this place is roof. The lit windows go into w. */
float roofs(vec2 q, float size, float seed, out float w){
  float col = floor(q.x / size), f = fract(q.x / size);
  float h = 0.35 + 1.5 * hash(vec2(col, seed)), kind = hash(vec2(col, seed + 3.0));
  // Gables, flats, and now and then a spire.
  float up = kind < 0.45 ? h + (0.5 - abs(f - 0.5)) * 1.3 : kind < 0.9 ? h : h + max(0.0, 0.5 - abs(f - 0.5) * 3.4) * 3.6;
  float stack = step(abs(f - 0.72), 0.07) * step(kind, 0.7) * (h + 0.85);
  float y = q.y / size;
  vec2 pane = vec2(f * 4.0, y * 3.2), cell = floor(pane);
  vec2 in0 = abs(fract(pane) - 0.5);
  w = step(max(in0.x * 1.4, in0.y), 0.3) * step(0.72, hash(cell + vec2(col * 7.0, seed))) * step(y, h - 0.12) * step(-3.0, y);
  return step(y, max(up, stack));
}

void main(){
  vec2 p = uView.xy + (uv * 2.0 - 1.0) * uView.zw;
  float ax = abs(p.x);
  if (ax < 3.5) discard;
  float side = sign(p.x);
  // Measured up the building, so that the edge stays with the bricks.
  vec2 wall = vec2(p.x, p.y + uUp);
  float course = floor(wall.y / BRICK);
  float brick = floor(wall.x / 1.15 + 0.5 * mod(course, 2.0));
  float bite = hash(vec2(brick, course));
  float chip = noise(wall * 3.1) - 0.5;
  // The further out, the more of it has gone.
  float flare = max(0.0, ax - 11.0) * 0.3;
  float d = -9.0; float near = 0.0; float foot = 0.0;
  for (int i = 0; i < uCount; i++) {
    vec3 h = uHoles[i];
    if (h.x != side) continue;
    float e = min(p.y - h.y, h.z - p.y);
    if (e > d) { d = e; foot = step(p.y - h.y, h.z - p.y); }
    near = max(near, smoothstep(-2.6, 1.6, e));
  }
  if (near <= 0.0) discard;
  d += flare + (bite - 0.5) * 0.85 + chip * 0.22;
  // The other way: how far past the face of the wall, brick by brick.
  float past = (ax - FACE) + (hash(vec2(course, side * 5.0)) - 0.35) * 0.75 + (noise(vec2(wall.y * 0.42, side * 9.0)) - 0.5) * 1.3 + chip * 0.2;
  float open = min(d, past);

  vec3 night = uSky * 0.55 + vec3(0.02, 0.05, 0.14);
  vec3 light = vec3(0.0); float cover = 0.0;
  // It comes in through the hole and falls on the air and the ironwork beside it.
  float spill = near * exp(-max(0.0, FACE - ax) / 2.4) * step(ax, FACE + 0.6);
  light += vec3(0.42, 0.58, 0.95) * spill * 0.13 * (0.8 + 0.2 * sin(p.y * 1.7 + uTime * 0.6));

  if (open > 0.0) {
    /* ---------- out there ---------- */
    vec2 s = (uv * 2.0 - 1.0) * uView.zw;            // stays with your eye: it is all a long way off
    float high = uv.y;
    vec3 c = mix(vec3(0.05, 0.085, 0.2), vec3(0.006, 0.013, 0.05), smoothstep(0.1, 0.95, high));
    c += vec3(0.2, 0.1, 0.11) * exp(-pow((high - 0.17) * 6.0, 2.0)) * 0.55;
    // Stars, and each of them thinks about it.
    vec2 g = s * 1.5; vec2 cell = floor(g); float star = hash(cell);
    vec2 to = fract(g) - 0.2 - 0.6 * vec2(hash(cell + 7.0), hash(cell + 9.0));
    c += vec3(0.8, 0.88, 1.0) * step(0.62, star) * exp(-dot(to, to) * 420.0) * (0.55 + 0.45 * sin(uTime * (1.0 + star * 3.0) + star * 40.0)) * smoothstep(0.25, 0.5, high) * 1.3;
    // The moon is on the right, where there is most room for it.
    vec2 mp = vec2(min(uView.z < 14.0 ? (FACE + uView.z) * 0.5 + 0.2 : uView.z * 0.62 + 4.2, 17.5), uView.w * 0.5);
    float r = distance(s, mp), R = min(2.5, max(0.95, (uView.z - FACE) * 0.5));
    float disc = smoothstep(R, R - 0.09, r);
    float seas = cloud((s - mp) * 1.2 / R + 3.0);
    c += vec3(0.5, 0.62, 0.95) * (0.34 * exp(-max(0.0, r - R) * 0.34) + 0.09);
    c = mix(c, vec3(1.25, 1.2, 1.05) * (0.72 + 0.5 * smoothstep(0.32, 0.62, seas)), disc);
    // Clouds go by in front of it, bright where they are thin and it is behind them.
    float far = cloud(vec2(s.x * 0.12 - uTime * 0.016, s.y * 0.3 + uUp * 0.004) + 4.0);
    float mist = cloud(vec2(s.x * 0.2 - uTime * 0.034, s.y * 0.46 + uUp * 0.009) + 31.0);
    float thick = smoothstep(0.46, 0.74, far) * 0.75;
    vec3 fleece = mix(vec3(0.05, 0.075, 0.16), vec3(0.5, 0.6, 0.84), exp(-r * 0.2) * 0.85 + 0.12);
    c = mix(c, fleece * (0.65 + 0.8 * far), thick);
    float edge = smoothstep(0.5, 0.58, mist) * (1.0 - smoothstep(0.58, 0.72, mist));
    c = mix(c, vec3(0.055, 0.08, 0.17), smoothstep(0.52, 0.78, mist) * 0.75) + vec3(0.5, 0.62, 0.9) * edge * 0.2 * exp(-r * 0.1);
    // The town, which goes down as you go up. Three streets of it, and somebody still awake in each.
    float ground = -uView.w * 0.52 - min(uUp, 700.0) * 0.012;
    for (int i = 0; i < 3; i++) {
      float k = float(i), size = 1.5 + k * 0.75, w;
      vec2 q = vec2(s.x + k * 3.7 + side * 2.0 + uView.x * (0.1 + k * 0.1), s.y - ground + 1.0 + k * 2.1);
      float roof = roofs(q, size, 11.0 + k * 13.0, w);
      vec3 slate = mix(vec3(0.075, 0.1, 0.2), vec3(0.014, 0.02, 0.05), k * 0.5);
      c = mix(c, slate + vec3(1.0, 0.56, 0.2) * w * (0.4 + k * 0.28), roof);
      c += vec3(0.1, 0.13, 0.24) * exp(-max(0.0, q.y) * 0.8) * 0.16;
    }
    light = c; cover = smoothstep(0.0, 0.05, open);
    // The thickness of the wall, in its own shade, just inside the edge.
    float deep = smoothstep(0.42, 0.0, open);
    light = mix(light, vec3(0.012, 0.013, 0.024) + vec3(0.09, 0.12, 0.2) * foot * step(d, past), deep * 0.9);
  } else {
    /* ---------- the edge: bricks with the paper off, and then the paper ---------- */
    float torn = -open;
    float stone = smoothstep(0.86, 0.72, torn + (bite - 0.5) * 0.5 + chip * 0.4) * near;
    vec2 in1 = vec2(fract(wall.x / 1.15 + 0.5 * mod(course, 2.0)), fract(wall.y / BRICK));
    float joint = smoothstep(0.0, 0.07, in1.x) * smoothstep(1.0, 0.93, in1.x) * smoothstep(0.0, 0.13, in1.y) * smoothstep(1.0, 0.87, in1.y);
    vec3 clay = mix(vec3(0.16, 0.07, 0.06), vec3(0.3, 0.14, 0.1), bite) * (0.7 + 0.6 * noise(wall * 7.0));
    clay = mix(vec3(0.05, 0.05, 0.065), clay, joint);
    // The moon catches whatever sticks out into it.
    float rim = smoothstep(0.17, 0.0, torn);
    vec3 b = clay * (0.35 + night * 0.9) + vec3(0.5, 0.64, 0.95) * rim * (0.5 + 0.5 * foot) * joint;
    // A lip of plaster and wallpaper, curling away.
    float curl = smoothstep(0.58, 0.66, torn + (bite - 0.5) * 0.5 + chip * 0.4);
    b = mix(b, vec3(0.34, 0.33, 0.36) * (0.5 + 0.8 * noise(wall * vec2(9.0, 2.0))), curl);
    light = mix(light, b, stone); cover = stone;
  }
  // A letter of the sign, burning: everything out there blushes.
  float red = uSign.w * exp(-length(vec2((p.x - uSign.x) * 0.5, max(0.0, abs(p.y - uSign.y) - uSign.z))) * 0.8);
  light += vec3(1.0, 0.1, 0.04) * red * 0.16 * (cover + spill);
  light += uLow * 0.1 * cover;
  o = vec4(light, cover);
}`;
