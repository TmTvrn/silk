/** The few moving lights that fall on everything alike: the walls, her, and you. */
import type { Rgb } from "./colour.ts";
import type { GL, Program } from "./gl.ts";

/** As many as the shaders have room for. */
export const MAX_LIGHTS = 4;

export interface Light {
  x: number;
  y: number;
  /** How far it reaches, in world units. */
  radius: number;
  strength: number;
  colour: Rgb;
}

const places = new Float32Array(MAX_LIGHTS * 4);
const colours = new Float32Array(MAX_LIGHTS * 3);

/** Hands a shader its `uLight` and `uLightC`. Empty places are lights with no strength. */
export function sendLights(gl: GL, shader: Program, lights: readonly Light[]): void {
  places.fill(0);
  colours.fill(0);
  for (let i = 0; i < MAX_LIGHTS; i++) {
    const l = lights[i];
    const p = i * 4;
    if (!l) {
      places[p + 2] = 1;
      continue;
    }
    places[p] = l.x;
    places[p + 1] = l.y;
    places[p + 2] = l.radius;
    places[p + 3] = l.strength;
    colours.set(l.colour, i * 3);
  }
  gl.uniform4fv(shader.uniforms.uLight as WebGLUniformLocation, places);
  gl.uniform3fv(shader.uniforms.uLightC as WebGLUniformLocation, colours);
}
