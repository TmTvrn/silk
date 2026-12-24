/** A picture of something modelled, laid into the scene over the shadow it throws on the wall behind it. */
export const FIGURE_FRAGMENT = `
in vec2 uv; out vec4 o; uniform sampler2D uTex;
uniform vec2 uOff;   // how far the shadow falls, in the picture's own measure
uniform vec3 uFog; uniform vec3 uLow; // the air, high and low, as the walls have it
uniform vec3 uAir;   // how much of it is in front, and the heights of the picture's foot and top
uniform vec3 uCast;  // how blurred it is, in mips; how dark; how much of all this there is yet
void main(){
  vec4 c = texture(uTex, uv);
  if (uAir.x > 0.0) {
    float high = smoothstep(-19.0, 17.0, mix(uAir.y, uAir.z, uv.y));
    vec3 air = uFog * (0.16 + 0.95 * high * high) + uLow * (1.0 - high) * 0.55;
    c.rgb = mix(c.rgb, air * c.a, uAir.x);
  }
  float s = 0.0;
  vec2 t = exp2(uCast.x) * 0.75 / vec2(textureSize(uTex, 0));
  for (int i = 0; i < 4; i++) s += textureLod(uTex, uv - uOff + t * vec2(i % 2 * 2 - 1, i / 2 * 2 - 1), uCast.x).a;
  o = vec4(c.rgb, c.a + (1.0 - c.a) * s * 0.25 * uCast.y) * uCast.z;
}`;
