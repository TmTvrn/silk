/**
 * The Weaver as a thing of wood, brass and silk. She is the puppet from
 * assets/weaver-puppet, posed by the same rig that has always moved her, lit by
 * the floor she is on, and photographed by three.js on the game's own context
 * into a picture that the scene lays in where she belongs (Compositor.figure).
 *
 * Loaded after everything else. Until it is here, or if it cannot be had, she
 * is drawn with a pen instead (weaverRig.ts).
 */
import * as THREE from "three";
import { materials, studio } from "../../../../assets/weaver-puppet/materials.js";
import { build } from "../../../../assets/weaver-puppet/model.js";
import type { Body } from "../../../../assets/weaver-puppet/moves/body.js";
import { G, embody } from "../../../../assets/weaver-puppet/moves/body.js";
import type { Point } from "../../../shared/point.ts";
import type { Sim } from "../../../sim/sim.ts";
import { WEAVER } from "../../../sim/tuning.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { GL } from "../../engine/gl.ts";
import type { Light } from "../../engine/lights.ts";
import type { Mood } from "../../engine/mood.ts";
import { LEG_COUNT, isHung } from "../anatomy.ts";
import { gapeOf } from "../head.ts";
import type { WeaverRig } from "../weaverRig.ts";
import { express } from "./face.ts";
import type { Figure, Limb } from "./figure.ts";

const MAPS = import.meta.glob<string>("../../../../assets/weaver-puppet/textures/small/*.jpg", { query: "?url", import: "default", eager: true });
const mapAt = (name: string): string => MAPS[`../../../../assets/weaver-puppet/textures/small/${name}.jpg`] as string;

/** How finely she is turned: enough for a dense desktop screen. */
const DETAIL = 0.42;
/** Her head is bigger than the drawing's. She is carried this much higher, so that her mouth is where your line goes. */
const LIFT = 0.42;
/** World units across that she can fill: the shaft, and a little. */
const WIDE = 26;
/** Seconds to come in over the drawing. */
const ARRIVES = 0.5;
/** How many of the fight's own lights fall on her: a flash, the hotel's doors, what she is about to do. */
const SPARKS = 2;

/** What the scene lays in: the texture, and which columns of the picture it covers. */
export interface Photograph {
  texture: WebGLTexture;
  left: number;
  width: number;
  /** 0 to 1. */
  there: number;
}

export class Puppet implements Figure {
  readonly mouth: Point = { x: 0, y: 0 };
  readonly tip: Point = { x: 0, y: 0 };
  readonly face: Point = { x: 0, y: 0 };
  readonly limbs: readonly Limb[] = Array.from({ length: LEG_COUNT }, () => ({ hip: [0, 0], knee: [0, 0], ankle: [0, 0], foot: [0, 0] }));
  /** How much of her has arrived, 0 to 1. */
  there = 0;
  private readonly gl: GL;
  private readonly three: THREE.WebGLRenderer;
  private readonly body: Body;
  private readonly stage = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 60);
  private readonly key = new THREE.DirectionalLight();
  private readonly rims = [new THREE.DirectionalLight(), new THREE.DirectionalLight()] as const;
  private readonly fill = new THREE.DirectionalLight();
  private readonly sparks = Array.from({ length: SPARKS }, () => new THREE.PointLight("#fff", 0, 0, 1.6));
  private plate: THREE.WebGLRenderTarget | null = null;
  private rig: WeaverRig | null = null;

  /** Fetches her. `calm` is waited for before the work that would be felt as a hitch. */
  static async hire(gl: GL, calm: () => Promise<void>): Promise<Puppet> {
    const surfaces = await materials(mapAt);
    await calm();
    const puppet = new Puppet(gl, surfaces);
    await puppet.rehearse();
    return puppet;
  }

  private constructor(gl: GL, surfaces: Awaited<ReturnType<typeof materials>>) {
    this.gl = gl;
    this.three = new THREE.WebGLRenderer({ canvas: gl.canvas as HTMLCanvasElement, context: gl });
    const { camera, fill, key, rims, sparks, stage, three } = this;
    three.setClearColor(0, 0);
    // Everything on her is solid, so there is no order to put it in; and asking after each shader would hold up the frame.
    three.sortObjects = false;
    three.debug.checkShaderErrors = false;
    three.shadowMap.enabled = true;
    three.shadowMap.type = THREE.PCFShadowMap;
    // The game grades her along with everything else.
    three.toneMapping = THREE.NoToneMapping;
    stage.environment = studio(three);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 3;
    key.shadow.normalBias = 0.03;
    key.shadow.bias = -0.0006;
    Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 34 });
    stage.add(key, key.target, fill, ...rims, ...sparks);
    camera.position.z = 30;

    const root = build(surfaces, DETAIL);
    this.body = embody(root, surfaces, { WEAVER, gapeOf, braced: true, lift: LIFT, plies: 420 });
    this.body.props.visible = true;
    this.body.still.visible = false;
    stage.add(root);
    this.handBack();
  }

  /** Has the card make ready for her, without holding anything up. */
  private async rehearse(): Promise<void> {
    this.three.setRenderTarget(this.film(64, 64));
    const ready = this.three.compileAsync(this.stage, this.camera);
    this.handBack();
    await ready;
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

  private film(width: number, height: number): THREE.WebGLRenderTarget {
    if (this.plate?.width === width && this.plate.height === height) return this.plate;
    this.plate?.dispose();
    const { gl } = this;
    const hdr = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    return (this.plate = new THREE.WebGLRenderTarget(width, height, {
      type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter
    }));
  }

  /** Puts her where the rig says she is. `dt` is time in the room, and `simDt` time in the fight. */
  update(sim: Sim, rig: WeaverRig, dt: number, simDt: number): void {
    const { body, limbs } = this;
    const fresh = rig !== this.rig;
    this.rig = rig;
    this.there = Math.min(1, this.there + dt / ARRIVES);
    if (fresh) body.forget();
    else if (simDt <= 0) return;
    this.countLegs(sim, rig, fresh);
    body.pose(sim, rig, { dt: Math.max(simDt, 1e-3), line: !isHung(sim.weaver.mode), cut: fresh, act: (want) => express(want, sim, rig.temper, sim.time) });
    place(this.mouth, body.mouth);
    place(this.tip, body.tip);
    this.face.x = this.mouth.x;
    this.face.y = this.mouth.y + 0.6;
    body.legs.forEach(({ now }, i) => {
      if (!now) return;
      const limb = limbs[i] as Limb;
      limb.hip = flat(now.hip);
      limb.knee = flat(now.knee);
      limb.ankle = flat(now.ankle);
      limb.foot = flat(now.foot);
    });
  }

  /** Whatever the game says is gone comes off; if we did not see it go, it went before we came in. */
  private countLegs(sim: Sim, rig: WeaverRig, fresh: boolean): void {
    this.body.legs.forEach((leg, i) => {
      if ((sim.weaver.legHp[i] as number) > 0) leg.cut = null;
      else if (!leg.cut) {
        if (!fresh && leg.now && rig.isFalling(i)) this.body.sever(i);
        else leg.cut = { gone: true };
      }
    });
  }

  /** Takes her picture: `view` and the size are the scene's. */
  photograph(view: Float32Array, width: number, height: number, mood: Mood, lights: readonly Light[]): Photograph {
    const { camera, three } = this;
    const [cx, cy, hw, hh] = view as unknown as [number, number, number, number];
    const px = (hh * 2) / height;
    // Always as many pixels, however the camera breathes, and always whole ones.
    const across = Math.min(width, Math.ceil((WIDE / 31) * height));
    const left = Math.min(width - across, Math.max(0, Math.round((width - across) / 2 - cx / px)));
    camera.left = G * (cx - hw + left * px);
    camera.right = camera.left + G * across * px;
    camera.top = G * (cy + hh);
    camera.bottom = G * (cy - hh);
    camera.updateProjectionMatrix();
    this.light(mood, lights);

    const plate = this.film(across, height);
    three.resetState();
    three.setRenderTarget(plate);
    three.render(this.stage, camera);
    this.handBack();
    const { __webglTexture: texture } = three.properties.get(plate.texture) as { __webglTexture: WebGLTexture };
    return { texture, left, width: across, there: this.there };
  }

  /** The floor's own light: the moon down the shaft, the air either side of her, and the lamps from underneath. */
  private light({ moon, ambient, fog, low, warm, lamps }: Mood, lights: readonly Light[]): void {
    const { fill, key, rims, sparks, stage } = this;
    const { x, y } = this.tip;
    const at = (light: THREE.DirectionalLight, dx: number, dy: number, dz: number): void => {
      light.target.position.set(G * x, G * (y - 6), 0);
      light.position.copy(light.target.position).add(new THREE.Vector3(dx, dy, dz));
      light.target.updateMatrixWorld();
    };
    at(key, -3, 12, 8);
    at(rims[0], -9, 3, -8);
    at(rims[1], 9, 4, -8);
    at(fill, 6, -10, 5);
    tint(key, moon, 2);
    for (const rim of rims) tint(rim, [moon[0] * 0.7 + fog[0] * 2, moon[1] * 0.7 + fog[1] * 2, moon[2] * 0.7 + fog[2] * 2], 2.6);
    tint(fill, [low[0] * 2 + warm[0] * lamps * 0.35, low[1] * 2 + warm[1] * lamps * 0.35, low[2] * 2 + warm[2] * lamps * 0.35], 1.2);
    stage.environmentIntensity = 0.1 + 2.4 * (ambient[0] + ambient[1] + ambient[2]) / 3 + 0.12 * moon[1];
    // The first of them is yours, and too small to reach her.
    sparks.forEach((spark, i) => {
      const from = lights[i + 1];
      if (!from) {
        spark.intensity = 0;
        return;
      }
      spark.position.set(G * from.x, G * from.y, 2);
      spark.color.setRGB(...from.colour);
      spark.intensity = from.strength * from.radius * 1.5;
      spark.distance = G * from.radius * 2.4;
    });
  }
}

const tint = (light: THREE.Light, [r, g, b]: Rgb, k: number): void => {
  light.color.setRGB(r, g, b);
  light.intensity = k;
};
const flat = ({ x, y }: THREE.Vector3): [number, number] => [x / G, y / G];
const place = (p: Point, { x, y }: THREE.Vector3): void => {
  p.x = x / G;
  p.y = y / G;
};
