import * as BABYLON from "@babylonjs/core";

/**
 * Additive, unlit, camera-facing glow sprites drawn as thin instances of a single quad.
 *
 * One batch = one draw call regardless of how many sprites are pushed. The sprite shape
 * comes from a tiny procedural texture (no external assets). Sprites lie in the XY gameplay
 * plane (the camera looks down +Z), so a sprite is described by a centre, a rotation about Z
 * and a length/width pair: a round spark is length == width, a streak or beam is length > width.
 *
 * Colours are linear and may exceed 1.0 to push the HDR bloom pass; black adds nothing.
 */
export type GlowSpriteShape = "dot" | "ring" | "shard" | "beam" | "disc";

const TEX_SIZE = 64;

function buildShapePixels(shape: GlowSpriteShape): Uint8Array {
  const data = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const half = (TEX_SIZE - 1) * 0.5;
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const nx = (x - half) / half;
      const ny = (y - half) / half;
      const r = Math.sqrt(nx * nx + ny * ny);
      let v: number;
      if (shape === "dot") {
        // Hot core + soft halo: reads as a glowing spark at any scale.
        const core = Math.exp(-r * r * 14.0);
        const halo = Math.max(0, 1.0 - r) * Math.max(0, 1.0 - r) * 0.55;
        v = Math.min(1, core + halo);
      } else if (shape === "ring") {
        const d = (r - 0.78) / 0.055;
        v = Math.exp(-d * d) + Math.max(0, 0.12 * (1.0 - Math.abs(r - 0.72) * 4.0));
        if (r > 1.0) v = 0;
        v = Math.min(1, v);
      } else if (shape === "beam") {
        // Even glow along the length, Gaussian across it, short soft taper at the ends:
        // backlights a long part (a leg) with a uniform burning edge, or draws a motion streak.
        const across = Math.exp(-ny * ny * 4.5);
        const ends = Math.min(1, (1.0 - Math.abs(nx)) * 5.0);
        v = across * Math.max(0, ends);
      } else if (shape === "disc") {
        // Soft-edged plateau: sized just past a silhouette, only a bright rim peeks out.
        const t = Math.max(0, Math.min(1, (r - 0.6) / 0.4));
        v = r > 1.0 ? 0 : 1.0 - t * t * (3.0 - 2.0 * t);
      } else {
        // Diamond shard with a bright spine: silk splinters / chitin flakes.
        const diamond = 1.0 - (Math.abs(nx) * 0.9 + Math.abs(ny) * 1.6);
        v = diamond > 0 ? Math.min(1, diamond * 2.2) : 0;
        v *= 0.65 + 0.35 * Math.exp(-ny * ny * 30.0);
      }
      const i = (y * TEX_SIZE + x) * 4;
      const b = Math.round(Math.max(0, Math.min(1, v)) * 255);
      data[i] = b;
      data[i + 1] = b;
      data[i + 2] = b;
      data[i + 3] = b;
    }
  }
  return data;
}

export class GlowSpriteBatch {
  public readonly capacity: number;
  private readonly mesh: BABYLON.Mesh;
  private readonly material: BABYLON.StandardMaterial;
  private readonly texture: BABYLON.RawTexture;
  private readonly matrices: Float32Array;
  private readonly colors: Float32Array;
  private count = 0;

  /**
   * @param overlay When true the sprites ignore the depth buffer (drawn over actors), so
   *   bursts on a body surface are never swallowed by the body itself.
   */
  constructor(
    name: string,
    scene: BABYLON.Scene,
    capacity: number,
    shape: GlowSpriteShape,
    overlay = false
  ) {
    this.capacity = Math.max(1, capacity);

    this.texture = BABYLON.RawTexture.CreateRGBATexture(
      buildShapePixels(shape),
      TEX_SIZE,
      TEX_SIZE,
      scene,
      true,
      false,
      BABYLON.Texture.TRILINEAR_SAMPLINGMODE
    );
    this.texture.name = `${name}_tex`;
    this.texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
    this.texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    this.texture.hasAlpha = false;

    this.material = new BABYLON.StandardMaterial(`${name}_mat`, scene);
    this.material.diffuseTexture = this.texture;
    this.material.emissiveColor = new BABYLON.Color3(1, 1, 1);
    this.material.diffuseColor = new BABYLON.Color3(0, 0, 0);
    this.material.specularColor = new BABYLON.Color3(0, 0, 0);
    this.material.disableLighting = true;
    this.material.backFaceCulling = false;
    this.material.disableDepthWrite = true;
    this.material.fogEnabled = false;
    this.material.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
    this.material.alphaMode = BABYLON.Constants.ALPHA_ADD;
    if (overlay) this.material.depthFunction = BABYLON.Constants.ALWAYS;

    this.mesh = BABYLON.MeshBuilder.CreatePlane(name, { size: 1 }, scene);
    this.mesh.material = this.material;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.doNotSyncBoundingInfo = true;
    this.mesh.receiveShadows = false;

    this.matrices = new Float32Array(this.capacity * 16);
    this.colors = new Float32Array(this.capacity * 4);
    this.mesh.thinInstanceSetBuffer("matrix", this.matrices, 16, false);
    this.mesh.thinInstanceSetBuffer("color", this.colors, 4, false);
    // Keep at least one (degenerate) instance alive so the mesh never falls back to
    // drawing its plain quad and the material never flips between shader variants.
    this.mesh.thinInstanceCount = 1;
    this.mesh.isVisible = false;
  }

  public get size(): number {
    return this.count;
  }

  public get isFull(): boolean {
    return this.count >= this.capacity;
  }

  public begin(): void {
    this.count = 0;
  }

  /**
   * Queue one sprite. `angle` rotates the sprite's length axis (local X) about +Z.
   * Returns false when the batch is full (sprite dropped).
   */
  public push(
    x: number,
    y: number,
    z: number,
    angle: number,
    length: number,
    width: number,
    r: number,
    g: number,
    b: number
  ): boolean {
    if (this.count >= this.capacity) return false;
    if (length <= 0.0001 || width <= 0.0001) return true;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const m = this.matrices;
    const o = this.count * 16;
    m[o] = c * length;
    m[o + 1] = s * length;
    m[o + 2] = 0;
    m[o + 3] = 0;
    m[o + 4] = -s * width;
    m[o + 5] = c * width;
    m[o + 6] = 0;
    m[o + 7] = 0;
    m[o + 8] = 0;
    m[o + 9] = 0;
    m[o + 10] = 1;
    m[o + 11] = 0;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
    const k = this.count * 4;
    this.colors[k] = r;
    this.colors[k + 1] = g;
    this.colors[k + 2] = b;
    this.colors[k + 3] = 1;
    this.count++;
    return true;
  }

  /** Convenience: a beam/streak from (x0,y0) to (x1,y1). */
  public pushSegment(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z: number,
    width: number,
    r: number,
    g: number,
    b: number
  ): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    return this.push(
      (x0 + x1) * 0.5,
      (y0 + y1) * 0.5,
      z,
      Math.atan2(dy, dx),
      len + width,
      width,
      r,
      g,
      b
    );
  }

  public end(): void {
    if (this.count === 0) {
      this.mesh.isVisible = false;
      return;
    }
    this.mesh.isVisible = true;
    this.mesh.thinInstanceCount = this.count;
    this.mesh.thinInstanceBufferUpdated("matrix");
    this.mesh.thinInstanceBufferUpdated("color");
  }

  public clear(): void {
    this.count = 0;
    this.mesh.isVisible = false;
  }

  public dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}
