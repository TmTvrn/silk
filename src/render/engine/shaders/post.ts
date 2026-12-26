/** What happens to the picture once it is drawn: bloom, down and up again, and then the grade. */
export const SCREEN_VERTEX = `
layout(location=0) in vec2 c; out vec2 uv;
void main(){ uv = c * 0.5 + 0.5; gl_Position = vec4(c, 0.0, 1.0); }`;

export const BLOOM_DOWN_FRAGMENT = `
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThr;
void main(){
  vec3 c = texture(uTex, uv).rgb * 4.0;
  c += texture(uTex, uv + uTexel * vec2(1, 1)).rgb + texture(uTex, uv + uTexel * vec2(-1, 1)).rgb;
  c += texture(uTex, uv + uTexel * vec2(1, -1)).rgb + texture(uTex, uv + uTexel * vec2(-1, -1)).rgb;
  c /= 8.0;
  if (uThr > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uThr, uThr * 2.2, l); c = min(c, vec3(6.0)); }
  o = vec4(c, 1.0);
}`;

export const BLOOM_UP_FRAGMENT = `
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uK;
void main(){
  vec2 t = uTexel; vec3 c = vec3(0.0);
  c += texture(uTex, uv + t * vec2(-2, 0)).rgb + texture(uTex, uv + t * vec2(2, 0)).rgb;
  c += texture(uTex, uv + t * vec2(0, -2)).rgb + texture(uTex, uv + t * vec2(0, 2)).rgb;
  c += 2.0 * (texture(uTex, uv + t * vec2(-1, 1)).rgb + texture(uTex, uv + t * vec2(1, 1)).rgb);
  c += 2.0 * (texture(uTex, uv + t * vec2(-1, -1)).rgb + texture(uTex, uv + t * vec2(1, -1)).rgb);
  o = vec4(c / 12.0 * uK, 1.0);
}`;

export const GRADE_FRAGMENT = `
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform sampler2D uBloom;
uniform vec4 uPost; // bloom, exposure, drain, how far in the corners have come
uniform vec3 uShade;
uniform float uTime; uniform vec2 uRes;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec3 c = texture(uTex, uv).rgb + texture(uBloom, uv).rgb * uPost.x;
  vec2 v = (uv - 0.5) * vec2(min(1.0, uRes.x / uRes.y * 1.25), 1.0);
  float vig = 1.0 - smoothstep(0.30, 0.95, length(v) * (1.28 + 0.42 * uPost.w));
  c *= mix(uShade, vec3(1.0), vig); // the corners go to the colour of the shadows, not to black
  c *= uPost.y;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  float l = dot(c, vec3(0.3, 0.6, 0.1));
  c = mix(c, vec3(l) * vec3(0.86, 0.94, 1.08), uPost.z);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  c += (hash(uv * uRes + fract(uTime) * 91.7) - 0.5) * 0.022;
  o = vec4(c, 1.0);
}`;
