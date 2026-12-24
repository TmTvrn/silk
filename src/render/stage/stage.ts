/**
 * The little stage that everything modelled stands on: one three.js renderer on
 * the game's own context, one set of lights that follows the mood of the floor,
 * and a camera that sees what the game's camera sees.
 *
 * Things stand at one of a few depths, back to front. When the scene comes to a
 * depth it has it photographed, and lays the picture in among what is painted
 * and drawn (Compositor.figure). An empty depth costs nothing.
 *
 * Three.js leaves the context as it likes, so everything here that calls it ends
 * with handBack().
 */
import * as THREE from "three";
import { studio } from "../../../assets/weaver-puppet/materials.js";
import { G } from "../../../assets/weaver-puppet/moves/body.js";
import type { Rgb } from "../engine/colour.ts";
import type { GL } from "../engine/gl.ts";
import type { Light } from "../engine/lights.ts";
import type { Mood } from "../engine/mood.ts";

/** How many of the fight's own lights fall on it all: a flash, the hotel's doors, what she is about to do. Yours is too small to reach. */
const SPARKS = 2;
/** World units across that anyone in the shaft can fill. */
const SHAFT = 26;
/** Pictures come in steps of this many pixels, so that one film does for all of nearly a size. */
const STEP = 64;

/** Back to front. `rooms` is behind the back wall, `shaft` behind her, `front` before her, and `air` before you. */
export type Depth = "rooms" | "shaft" | "her" | "front" | "you" | "air";
/** A part of the world: its middle, and its size. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** What the scene lays in: the texture, and which pixels of the picture it covers. */
export interface Photograph {
  texture: WebGLTexture;
  left: number;
  bottom: number;
  width: number;
  height: number;
  /** How much of it has arrived, 0 to 1. */
  there: number;
}
/** How a depth is lit and seen. Change it as you go. */
export interface Setting {
  /** In world units: whatever stands in here is drawn as large as life. */
  readonly world: THREE.Group;
  /** In her own units, which are G to one of the world's. */
  readonly hers: THREE.Group;
  /** Only this much of the picture is taken. Null for all of the shaft that shows. */
  frame: Frame | null;
  /** The whole window, not only the shaft. */
  wide: boolean;
  /** How strongly the floor's light and air fall here, 1 being as they fall on her. */
  light: number;
  air: number;
  there: number;
}

/** One request to be put together when nobody will feel it. */
export type Calm = () => Promise<void>;

export class Stage {
  readonly calm: Calm;
  readonly hdr: boolean;
  private readonly gl: GL;
  private readonly three: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 80);
  private readonly key = new THREE.DirectionalLight();
  private readonly rims = [new THREE.DirectionalLight(), new THREE.DirectionalLight()] as const;
  private readonly fill = new THREE.DirectionalLight();
  private readonly sparks = Array.from({ length: SPARKS }, () => new THREE.PointLight("#fff", 0, 0, 1.6));
  private readonly films = new Map<Depth, THREE.WebGLRenderTarget>();
  private readonly depths: Record<Depth, Setting>;

  constructor(gl: GL, calm: Calm) {
    this.gl = gl;
    this.calm = calm;
    this.hdr = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    this.three = new THREE.WebGLRenderer({ canvas: gl.canvas as HTMLCanvasElement, context: gl });
    const { camera, fill, key, rims, scene, sparks, three } = this;
    three.setClearColor(0, 0);
    three.sortObjects = false;
    // Asking after each shader would hold up the frame.
    three.debug.checkShaderErrors = false;
    three.shadowMap.enabled = true;
    three.shadowMap.type = THREE.PCFShadowMap;
    // The game grades it all along with everything else.
    three.toneMapping = THREE.NoToneMapping;
    scene.environment = studio(three);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 3;
    key.shadow.normalBias = 0.03;
    key.shadow.bias = -0.0006;
    scene.add(key, key.target, fill, ...rims, ...sparks);
    camera.position.z = 40;
    const setting = (wide = false): Setting => {
      const [world, hers] = [new THREE.Group(), new THREE.Group()];
      world.scale.setScalar(G);
      world.visible = hers.visible = false;
      scene.add(world, hers);
      return { world, hers, frame: null, wide, light: 1, air: 1, there: 1 };
    };
    this.depths = { rooms: setting(true), shaft: setting(), her: setting(), front: setting(), you: setting(), air: setting(true) };
    this.handBack();
  }

  at(depth: Depth): Setting {
    return this.depths[depth];
  }

  /** Makes the card ready for something, without holding anything up. It joins its depth afterwards, hidden if it was hidden. */
  async rehearse(what: THREE.Object3D): Promise<void> {
    const { visible, parent } = what;
    what.visible = true;
    this.scene.add(what);
    const film = this.film("her", 64, 64);
    this.three.setRenderTarget(film);
    const ready = this.three.compileAsync(what, this.camera, this.scene);
    this.handBack();
    what.removeFromParent();
    parent?.add(what);
    what.visible = visible;
    await ready;
  }

  /** Whether anybody is standing there. */
  peopled(depth: Depth): boolean {
    const { world, hers } = this.depths[depth];
    return world.children.some((c) => c.visible) || hers.children.some((c) => c.visible);
  }

  /** Takes the picture of one depth. `view` and the size are the scene's. Leaves the scene's own canvas unbound: Compositor.figure() finds it again. */
  photograph(depth: Depth, view: Float32Array, w: number, h: number, mood: Mood, lights: readonly Light[]): Photograph | null {
    const { camera, depths, scene, three } = this;
    const here = depths[depth];
    if (here.there <= 0 || !this.peopled(depth)) return null;
    const [cx, cy, , hh] = view as unknown as [number, number, number, number];
    const px = (hh * 2) / h;
    // Always as many pixels, however the camera breathes, and always whole ones.
    const f = here.frame;
    const least = f ? STEP * Math.ceil(f.width / px / STEP) : here.wide ? w : Math.ceil((SHAFT / 31) * h);
    const width = Math.min(w, least);
    const height = f ? Math.min(h, STEP * Math.ceil(f.height / px / STEP)) : h;
    const left = clamp(Math.round((w - width) / 2 + ((f ? f.x : 0) - cx) / px), 0, w - width);
    const bottom = f ? clamp(Math.round((h - height) / 2 + (f.y - cy) / px), 0, h - height) : 0;
    const [x, y] = [cx + (left + width / 2 - w / 2) * px, cy + (bottom + height / 2 - h / 2) * px];
    if (f && (Math.abs(f.x - x) > (f.width + width * px) / 2 || Math.abs(f.y - y) > (f.height + height * px) / 2)) return null;
    camera.left = G * (x - (width * px) / 2);
    camera.right = G * (x + (width * px) / 2);
    camera.top = G * (y + (height * px) / 2);
    camera.bottom = G * (y - (height * px) / 2);
    camera.updateProjectionMatrix();

    for (const one of Object.values(depths)) one.world.visible = one.hers.visible = one === here;
    this.light(here, x, y, width * px, height * px, mood, lights);
    const film = this.film(depth, width, height);
    three.resetState();
    three.setRenderTarget(film);
    three.render(scene, camera);
    this.handBack();
    const { __webglTexture: texture } = three.properties.get(film.texture) as { __webglTexture: WebGLTexture };
    return { texture, left, bottom, width, height, there: here.there };
  }

  /** The floor's own light: the moon down the shaft, the air either side, and the lamps from underneath. */
  private light({ light: k, air }: Setting, x: number, y: number, width: number, height: number, { moon, ambient, fog, low, warm, lamps }: Mood, lights: readonly Light[]): void {
    const { fill, key, rims, scene, sparks } = this;
    const at = (light: THREE.DirectionalLight, dx: number, dy: number, dz: number): void => {
      light.target.position.set(G * x, G * y, 0);
      light.position.copy(light.target.position).add(new THREE.Vector3(dx, dy, dz));
      light.target.updateMatrixWorld();
    };
    at(key, -4, 16, 10.7);
    at(rims[0], -9, 3, -8);
    at(rims[1], 9, 4, -8);
    at(fill, 6, -10, 5);
    const reach = (G * Math.max(width, height)) / 2;
    const { camera } = key.shadow;
    if (Math.abs(camera.top - reach) > 0.01) {
      Object.assign(camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 44 });
      camera.updateProjectionMatrix();
    }
    tint(key, moon, 2 * k);
    for (const rim of rims) tint(rim, [moon[0] * 0.7 + fog[0] * 2, moon[1] * 0.7 + fog[1] * 2, moon[2] * 0.7 + fog[2] * 2], 2.6 * air);
    tint(fill, [low[0] * 2 + warm[0] * lamps * 0.35, low[1] * 2 + warm[1] * lamps * 0.35, low[2] * 2 + warm[2] * lamps * 0.35], 1.2 * air);
    scene.environmentIntensity = (0.1 + (2.4 * (ambient[0] + ambient[1] + ambient[2])) / 3 + 0.12 * moon[1]) * air;
    sparks.forEach((spark, i) => {
      const from = lights[i + 1];
      if (!from) {
        spark.intensity = 0;
        return;
      }
      spark.position.set(G * from.x, G * from.y, 2);
      spark.color.setRGB(...from.colour);
      spark.intensity = from.strength * from.radius * 1.5 * k;
      spark.distance = G * from.radius * 2.4;
    });
  }

  private film(depth: Depth, width: number, height: number): THREE.WebGLRenderTarget {
    // Those of a size share one: a picture is laid in before the next is taken.
    const whole = depth === "shaft" || depth === "her" || depth === "front" ? "her" : depth === "air" ? "rooms" : depth;
    const old = this.films.get(whole);
    if (old?.width === width && old.height === height) return old;
    old?.dispose();
    const film = new THREE.WebGLRenderTarget(width, height, {
      type: this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter
    });
    this.films.set(whole, film);
    return film;
  }

  /** Leaves the context as the game expects to find it. */
  private handBack(): void {
    const { gl } = this;
    this.three.setRenderTarget(null);
    this.three.resetState();
    gl.bindVertexArray(null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }
}

const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const tint = (light: THREE.Light, [r, g, b]: Rgb, k: number): void => {
  light.color.setRGB(r, g, b);
  light.intensity = k;
};
