/**
 * Her, put away: the painting of it, laid over the shape she makes when she
 * hangs from you. Only what faces you is there. It is all there from the start,
 * and winding is moving the edge up to which it can be seen.
 */
import * as THREE from "three";
import { clamp01, lerp } from "../../../shared/math.ts";
import { picture } from "./picture.ts";

/** Up and down are measured from her middle with her head up, in world units, as is everything here. */
export const FOOT = -11.2;
export const TOP = 4.6;
/** Pixels of the painting to a unit, on its sheet; and where on that the cut-out begins, and its width. */
const SCALE = 880 / (TOP - FOOT);
const ABOVE = 66;
const WIDE = 400;

type Outline = readonly (readonly [number, number])[];
/** How wide the painted one is, from the top down, in pixels: with her legs tied to her sides, and without. */
const PAINTED: Outline = [
  [66, 7], [90, 28], [130, 43], [170, 60], [210, 80], [250, 95], [290, 123], [308, 140], [318, 186], [482, 186], [490, 136], [510, 145], [550, 170], [590, 187],
  [640, 193], [690, 182], [750, 170], [790, 163], [830, 144], [850, 132], [870, 112], [890, 84], [908, 42], [930, 40], [946, 40]
];
const BODY: Outline = [[66, 7], [130, 43], [210, 80], [250, 95], [290, 123], [320, 133], [480, 133], [490, 136], [550, 170], [640, 193], [750, 170], [830, 144], [870, 112], [908, 42], [946, 34]];
/** How wide she is herself, from the foot up. Where she is wider, the painting stretches: nothing of her may stick out. */
const HER: Outline = [[-11.2, 0.3], [-10.8, 0.5], [-10, 0.85], [-9, 1.75], [-8.2, 2.6], [-7, 3.2], [-5.7, 3.36], [-4.4, 3.15], [-3.3, 2.35], [-2.6, 1.78], [0.3, 1.9], [2.5, 1.8], [3.3, 1.3], [4.1, 0.85], [4.6, 0.1]];
/** The four on either side: what is left of eight legs. */
const LEGS = [338, 380, 419, 460] as const;

const ROWS = 110;
const COLS = 40;
/** How round she is from front to back, for how wide. */
const DEEP = 0.8;
/** It slants, as the bands in the painting do. */
const SLANT = 0.16;

function along(line: Outline, at: number): number {
  let i = 1;
  while (i < line.length - 1 && at > (line[i] as readonly [number, number])[0]) i++;
  const [[a, ra], [b, rb]] = [line[i - 1], line[i]] as [readonly [number, number], readonly [number, number]];
  return lerp(ra, rb, clamp01((at - a) / (b - a)));
}
const rowOf = (v: number): number => ABOVE + (TOP - v) * SCALE;
export const girthAt = (v: number): number => Math.max(along(PAINTED, rowOf(v)) / SCALE, along(HER, v) + 0.08);

function shape(): THREE.BufferGeometry {
  const [position, uv, index]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i <= ROWS; i++) {
    const v = lerp(TOP, FOOT, i / ROWS);
    const row = rowOf(v);
    const painted = along(PAINTED, row);
    const wide = girthAt(v);
    const body = Math.min(wide, (along(BODY, row) * wide) / painted);
    const leg = Math.max(...LEGS.map((y) => 1 - ((row - y) / 21) ** 2));
    for (let j = 0; j <= COLS; j++) {
      // Closer together toward the sides, where it turns away.
      const across = Math.sin((j / COLS - 0.5) * Math.PI);
      const x = across * wide;
      const round = body * DEEP * Math.sqrt(Math.max(0, 1 - (x / body) ** 2));
      position.push(x, v - TOP, Math.max(round, painted > 150 && leg > 0 && Math.abs(x) > body * 0.8 ? 0.42 * Math.sqrt(leg) : 0));
      uv.push(0.5 + (across * painted) / WIDE, 1 - (row - ABOVE) / 880);
      if (i === ROWS || j === COLS) continue;
      const k = i * (COLS + 1) + j;
      index.push(k, k + COLS + 1, k + 1, k + 1, k + COLS + 1, k + COLS + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export class Bundle {
  readonly root = new THREE.Group();
  private readonly level = { value: FOOT };

  static async make(): Promise<Bundle> {
    const [map, bumps] = await Promise.all([
      picture(new URL("../../../../assets/puppets/textures/art/shroud.webp", import.meta.url)),
      picture(new URL("../../../../assets/puppets/textures/art/shroud-n.avif", import.meta.url), false)
    ]);
    return new Bundle(map, bumps);
  }
  private constructor(map: THREE.Texture, normalMap: THREE.Texture) {
    const silk = new THREE.MeshStandardMaterial({ map, normalMap, alphaTest: 0.5, roughness: 1, color: "#e6e0d6" });
    silk.name = "shroud";
    silk.customProgramCacheKey = () => "shroud";
    silk.onBeforeCompile = (s) => {
      s.uniforms.level = this.level;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 spot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nspot=position.xy;");
      // The last of it so far: a slanting edge, a little frayed, with its own thickness turned from the light.
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 spot;uniform float level;").replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float left_=level-spot.y+spot.x*${SLANT}+.035*sin(spot.x*9.)+.022*sin(spot.x*31.+1.)+.012*sin(spot.x*83.);
        if(left_<0.)discard;
        diffuseColor.rgb*=1.-.45*(1.-smoothstep(0.,.09,left_))*step(.0,left_);`
      );
    };
    const mesh = new THREE.Mesh(shape(), silk);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.root.add(mesh);
    this.wind(FOOT);
  }

  /** As far up as this, in the middle. */
  wind(level: number): void {
    this.level.value = level - TOP;
  }
}
/** How much higher the edge is at some distance to the right. */
export const slantAt = (u: number): number => u * SLANT;
