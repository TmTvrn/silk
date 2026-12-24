/** Slime in the round: every patch, string and drop of it is a card with the shape worked out on it, and the painted slime for its colour. */
import * as THREE from "three";
import { GOO } from "../../../engine/shaders/goo.ts";
import type { Wet } from "../wet.ts";

const ROOM = 256;
/** How far a patch reaches from its middle. */
const REACH = 2.9;

const VERTEX = `
attribute vec4 from; // one end and the other
attribute vec4 made; // how thick at each, what kind (0 a string, 1 a patch), how solid
attribute vec4 patchy; // which way is into the shaft, which patch, how old, how grown
varying vec2 vAt; varying vec4 vFrom; varying vec4 vMade; varying vec4 vPatch;`;
const PLACE = `
vec2 along = from.zw - from.xy;
float far = length(along);
vec2 u = far > 1e-4 ? along / far : vec2(1.0, 0.0);
float pad = max(made.x, made.y) + 0.06;
vec2 at = mix(from.xy, from.zw, position.x * 0.5 + 0.5) + u * position.x * pad + vec2(-u.y, u.x) * position.y * pad;
vAt = at; vFrom = from; vMade = made; vPatch = patchy;
vec3 transformed = vec3(at, 0.0);`;

const FRAGMENT = `
varying vec2 vAt; varying vec4 vFrom; varying vec4 vMade; varying vec4 vPatch;
uniform sampler2D uPainted;
${GOO}
// How far down a string.
float down(vec2 p){
  vec2 d = vFrom.zw - vFrom.xy;
  return clamp(dot(p - vFrom.xy, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
}
float wet(vec2 p){
  if (vMade.z > 0.5) return goo(vec2((p.x - vFrom.x) * vPatch.x, p.y - vFrom.y), vPatch.y, vPatch.z, vPatch.w);
  float h = down(p);
  return length(p - mix(vFrom.xy, vFrom.zw, h)) - mix(vMade.x, vMade.y, h);
}`;
/** Which way it faces comes from how far in it is; the picture knows what colour that is. Thin at the edge, you see through it. */
const COLOUR = `
float d = wet(vAt);
float px = max(fwidth(vAt.x), fwidth(vAt.y));
float cover = clamp(0.5 - d / px, 0.0, 1.0);
if (cover <= 0.0) discard;
vec2 slope = vec2(wet(vAt + vec2(0.02, 0.0)) - d, wet(vAt + vec2(0.0, 0.02)) - d) / 0.02;
slope /= max(1.0, length(slope));
float thick = vMade.z > 0.5 ? 0.34 : max(0.02, mix(vMade.x, vMade.y, down(vAt)));
float t = 1.0 - clamp(-d / thick, 0.0, 1.0);
vec3 facing = normalize(vec3(slope * t, sqrt(max(0.05, 1.0 - t * t))));
vec3 paint = texture2D(uPainted, vec2(0.25 + facing.x * 0.235, 0.5 + facing.y * 0.47)).rgb;
// The specks in it are its own, and run down with it.
vec2 speck = abs(fract((vAt - vFrom.xy + vPatch.y) * 0.36) * 2.0 - 1.0);
float fine = texture2D(uPainted, vec2(0.505 + speck.x * 0.49, 0.01 + speck.y * 0.98)).g;
paint *= mix(1.0, fine / 0.2158, vMade.z > 0.5 ? 0.85 : 0.4);
float shine = smoothstep(0.32, 0.62, dot(paint, vec3(0.333)));
float rim = smoothstep(0.55, 1.0, t);
paint = mix(paint, vec3(0.62, 0.68, 0.66), rim * 0.35);
diffuseColor.rgb = paint * vec3(1.0, 1.08, 1.08);
diffuseColor.a = cover * vMade.w * clamp(mix(0.9, 0.55, rim) + shine * 0.3, 0.0, 1.0);`;

export class Goo implements Wet {
  readonly mesh: THREE.Mesh;
  private readonly from = attribute();
  private readonly made = attribute();
  private readonly patchy = attribute();
  private readonly shape = new THREE.InstancedBufferGeometry();
  private readonly paint: THREE.MeshStandardMaterial;
  private n = 0;

  constructor(painted: THREE.Texture) {
    const { shape } = this;
    shape.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    shape.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    shape.setIndex([0, 1, 2, 0, 2, 3]);
    shape.setAttribute("from", this.from).setAttribute("made", this.made).setAttribute("patchy", this.patchy);
    this.paint = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.22, metalness: 0 });
    this.paint.onBeforeCompile = (shader) => {
      shader.uniforms["uPainted"] = { value: painted };
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>${VERTEX}`).replace("#include <begin_vertex>", PLACE);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>${FRAGMENT}`)
        .replace("#include <color_fragment>", COLOUR)
        .replace("#include <normal_fragment_begin>", "vec3 normal = facing; vec3 nonPerturbedNormal = normal;");
    };
    this.mesh = new THREE.Mesh(shape, this.paint);
    this.mesh.frustumCulled = false;
    this.settle();
  }

  slime(x: number, y: number, into: number, seed: number, age: number, grow: number): void {
    this.put(x, y, x, y, REACH, REACH, 1, 1, into, seed, age, grow);
  }
  limb(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, _c?: unknown, _rim?: number, _gloss?: number, _self?: number, alpha = 1): void {
    this.put(ax, ay, bx, by, ra, rb, 0, alpha);
  }
  ball(x: number, y: number, r: number, _c?: unknown, _rim?: number, _gloss?: number, _self?: number, alpha = 1): void {
    this.put(x, y, x, y, r, r, 0, alpha);
  }
  /** That is all of it for now. */
  settle(): void {
    this.shape.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) for (const a of [this.from, this.made, this.patchy]) a.needsUpdate = true;
    this.n = 0;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.shape.dispose();
    this.paint.dispose();
  }

  private put(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, kind: number, solid: number, into = 1, seed = 0, age = 0, grow = 1): void {
    if (this.n >= ROOM) return;
    this.from.setXYZW(this.n, ax, ay, bx, by);
    this.made.setXYZW(this.n, ra, rb, kind, solid);
    this.patchy.setXYZW(this.n++, into, seed, age, grow);
  }
}
const attribute = (): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage);
