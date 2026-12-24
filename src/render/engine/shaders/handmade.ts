/**
 * What moves about in the painted rooms, laid in as something that was sewn and
 * carved, over the shade it throws. It is drawn by itself first, so that this can see where it ends.
 */
export const HANDMADE_FRAGMENT = `
in vec2 uv; out vec4 o;
uniform sampler2D uTex;
uniform vec3 uPx;    // pixels to a world unit, and one of them across and up the picture
uniform vec2 uFrom;  // the bottom left corner of the window, from something that goes along with it
uniform vec3 uSky;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f *= f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}
// Fibres lie more or less along each other, in tufts. The finest are left out where the window has not the pixels for them.
float nap(vec2 p){
  float fine = smoothstep(50.0, 110.0, uPx.x);
  return soft(p * 4.0) * 0.4 + soft(p * vec2(13.0, 5.0) + soft(p * 3.0) * 2.0) * (0.6 - 0.3 * fine) + soft(p * vec2(34.0, 14.0)) * 0.3 * fine;
}
void main(){
  vec2 one = uPx.x * uPx.yz;
  vec4 c = texture(uTex, uv);
  // It keeps the light from what is close behind it: down, and a little to the right.
  float shaded = 0.0;
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.047;
    shaded += texture(uTex, uv + (vec2(-0.13, 0.2) + 0.13 * vec2(cos(a), sin(a))) * one).a;
  }
  shaded *= 0.1;
  if (c.a > 0.004) {
    vec2 p = uFrom + uv / one;
    // Round the edge it turns away from you.
    float in0 = texture(uTex, uv + vec2(0.07, 0.0) * one).a + texture(uTex, uv - vec2(0.07, 0.0) * one).a
      + texture(uTex, uv + vec2(0.0, 0.07) * one).a + texture(uTex, uv - vec2(0.0, 0.07) * one).a;
    float turned = smoothstep(1.6, 4.0, in0);
    float n = nap(p);
    float lit = n - nap(p + vec2(0.02, 0.04));
    vec3 made = c.rgb * mix(0.52, 0.94, turned) * (0.8 + n * 0.28 + lit * 0.7);
    made += uSky * c.a * (max(0.0, lit) * 0.16 + (1.0 - turned) * n * 0.05);
    // Light is not made of anything.
    float bright = smoothstep(0.7, 1.3, max(c.r, max(c.g, c.b)));
    c.rgb = mix(c.rgb, made, c.a * (1.0 - bright));
  }
  o = vec4(c.rgb, c.a + (1.0 - c.a) * shaded);
}`;
