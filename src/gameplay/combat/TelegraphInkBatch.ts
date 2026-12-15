import * as BABYLON from "@babylonjs/core";

/**
 * Alpha-blended ("ink") sprites drawn as thin instances of one quad: the solid-colour
 * counterpart of the additive GlowSpriteBatch. Additive glow vanishes on bright or saturated
 * backgrounds (bloom, the berserk red wash); ink sprites replace the background instead, so an
 * aim lane, a reticle or a dark outline keeps its value contrast anywhere in the shaft.
 *
 * One batch = one shape = one draw call. Shapes are tiny procedural textures (no assets).
 * Sprites lie in the XY gameplay plane; `angle` rotates the sprite's length axis (local X)
 * about +Z. Colours are linear RGB (may exceed 1.0 to feed bloom) plus a per-sprite alpha.
 * By default every sprite ignores the depth buffer (drawn over actors). A depth-tested batch
 * ("under" ink, e.g. attack telegraphs placed just behind the gameplay plane) is hidden by
 * opaque actors in front of it, such as the tether strand.
 */
export type InkShape = "bar" | "disc" | "chevron" | "notch" | "hairline" | "ring" | "web" | "dart";

interface ShapeSpec {
  w: number;
  h: number;
  mips: boolean;
}

const SPECS: Record<InkShape, ShapeSpec> = {
  bar: { w: 8, h: 64, mips: false },
  disc: { w: 64, h: 64, mips: true },
  chevron: { w: 64, h: 64, mips: true },
  notch: { w: 64, h: 64, mips: true },
  hairline: { w: 256, h: 256, mips: true },
  ring: { w: 128, h: 128, mips: true },
  web: { w: 128, h: 128, mips: true },
  dart: { w: 64, h: 64, mips: true }
};

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  const cx = ax + dx * t - px;
  const cy = ay + dy * t - py;
  return Math.sqrt(cx * cx + cy * cy);
}

/** Deterministic tiny LCG so the web pattern is identical on every boot. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Web splat strands: radial spokes + sagging polygon rings, as segment endpoints. */
function buildWebSegments(): Float32Array {
  const rng = makeRng(0x5eed1);
  const spokes = 9;
  const ringRadii = [0.3, 0.52, 0.74];
  const angles: number[] = [];
  const lens: number[] = [];
  for (let i = 0; i < spokes; i++) {
    angles.push((i / spokes) * Math.PI * 2 + (rng() - 0.5) * 0.32);
    lens.push(0.8 + rng() * 0.17);
  }
  const segs: number[] = [];
  for (let i = 0; i < spokes; i++) {
    segs.push(0, 0, Math.cos(angles[i]) * lens[i], Math.sin(angles[i]) * lens[i]);
  }
  for (let r = 0; r < ringRadii.length; r++) {
    for (let i = 0; i < spokes; i++) {
      const j = (i + 1) % spokes;
      const ra = ringRadii[r] * (0.92 + rng() * 0.14);
      const rb = ringRadii[r] * (0.92 + rng() * 0.14);
      const ax = Math.cos(angles[i]) * ra;
      const ay = Math.sin(angles[i]) * ra;
      const bx = Math.cos(angles[j]) * rb;
      const by = Math.sin(angles[j]) * rb;
      // Thread sags toward the centre: two sub-segments through a pulled-in midpoint.
      const mx = (ax + bx) * 0.5 * 0.86;
      const my = (ay + by) * 0.5 * 0.86;
      segs.push(ax, ay, mx, my, mx, my, bx, by);
    }
  }
  return new Float32Array(segs);
}

/** Returns [alpha, luminance] for normalised coordinates u (length axis), v (width axis). */
function sampleShape(shape: InkShape, u: number, v: number, web: Float32Array | null): [number, number] {
  const r = Math.sqrt(u * u + v * v);
  switch (shape) {
    case "bar": {
      // Uniform along the length, solid core with a soft edge across the width.
      const av = Math.abs(v);
      const a = 1 - smoothstep(0.62, 1.0, av);
      return [a, 0.8 + 0.2 * (1 - av)];
    }
    case "disc": {
      const a = 1 - smoothstep(0.72, 1.0, r);
      return [a, 0.72 + 0.28 * (1 - r * r)];
    }
    case "chevron": {
      // ">" pointing along +u.
      const d = Math.min(segDist(u, v, -0.55, 0.78, 0.5, 0), segDist(u, v, 0.5, 0, -0.55, -0.78));
      return [1 - smoothstep(0.13, 0.22, d), 1];
    }
    case "notch": {
      // ">" with its tip cut away: two converging arms that leave the centre line (the
      // tether) visible through every chevron of an aim lane.
      const d = Math.min(segDist(u, v, -0.55, 0.78, 0.5, 0), segDist(u, v, 0.5, 0, -0.55, -0.78));
      const arms = 1 - smoothstep(0.13, 0.22, d);
      return [arms * smoothstep(0.15, 0.24, Math.abs(v)), 1];
    }
    case "hairline": {
      // Thin ring at r = 0.94 (target ring drawn around the larva, never over it).
      return [1 - smoothstep(0.014, 0.026, Math.abs(r - 0.94)), 1];
    }
    case "ring": {
      const a = 1 - smoothstep(0.022, 0.045, Math.abs(r - 0.92));
      return [a, 1];
    }
    case "dart": {
      // Filled arrowhead pointing along +u: tip at u = 1, barbs at (-1, +-1), with a shallow
      // notch in the back so it reads as an arrow, not a plain triangle.
      const av = Math.abs(v);
      const side = ((1 - u) * 0.5 - av) * 0.894;
      const back = (u + 0.55 + 0.45 * av) * 0.912;
      const d = Math.min(side, back);
      return [smoothstep(-0.02, 0.035, d), 0.9 + 0.1 * (1 - av)];
    }
    case "web": {
      if (!web) return [0, 1];
      let d = 10;
      for (let i = 0; i < web.length; i += 4) {
        const sd = segDist(u, v, web[i], web[i + 1], web[i + 2], web[i + 3]);
        if (sd < d) d = sd;
      }
      const strand = 1 - smoothstep(0.022, 0.045, d);
      const blob = 1 - smoothstep(0.1, 0.17, r);
      const film = 0.16 * (1 - smoothstep(0.55, 0.85, r));
      return [Math.min(1, strand + blob + film), 0.75 + 0.25 * Math.max(strand, blob)];
    }
  }
}

function buildPixels(shape: InkShape): Uint8Array {
  const spec = SPECS[shape];
  const data = new Uint8Array(spec.w * spec.h * 4);
  const web = shape === "web" ? buildWebSegments() : null;
  for (let y = 0; y < spec.h; y++) {
    for (let x = 0; x < spec.w; x++) {
      const u = ((x + 0.5) / spec.w) * 2 - 1;
      const v = ((y + 0.5) / spec.h) * 2 - 1;
      const [a, lum] = sampleShape(shape, u, v, web);
      const i = (y * spec.w + x) * 4;
      const l = Math.round(Math.max(0, Math.min(1, lum)) * 255);
      data[i] = l;
      data[i + 1] = l;
      data[i + 2] = l;
      data[i + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
  }
  return data;
}

export class TelegraphInkBatch {
  public readonly capacity: number;
  private readonly mesh: BABYLON.Mesh;
  private readonly material: BABYLON.StandardMaterial;
  private readonly texture: BABYLON.RawTexture;
  private readonly matrices: Float32Array;
  private readonly colors: Float32Array;
  private count = 0;

  /**
   * @param layer Draw-order layer among transparent meshes: higher layers draw later (on top).
   *   Implemented as a tiny camera-ward offset of the batch (sorting distance); sprites keep
   *   their own z. Negative layers draw before the additive glow batches.
   * @param depthTest When true the sprites are depth-tested against opaque geometry (no depth
   *   write), so actors in front of them (the tether strand) stay on top.
   */
  constructor(
    name: string,
    scene: BABYLON.Scene,
    capacity: number,
    shape: InkShape,
    layer = 0,
    depthTest = false
  ) {
    this.capacity = Math.max(1, capacity);
    const spec = SPECS[shape];

    this.texture = BABYLON.RawTexture.CreateRGBATexture(
      buildPixels(shape),
      spec.w,
      spec.h,
      scene,
      spec.mips,
      false,
      spec.mips ? BABYLON.Texture.TRILINEAR_SAMPLINGMODE : BABYLON.Texture.BILINEAR_SAMPLINGMODE
    );
    this.texture.name = `${name}_tex`;
    this.texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
    this.texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    this.texture.hasAlpha = true;

    this.material = new BABYLON.StandardMaterial(`${name}_mat`, scene);
    this.material.diffuseTexture = this.texture;
    this.material.useAlphaFromDiffuseTexture = true;
    this.material.emissiveColor = new BABYLON.Color3(1, 1, 1);
    this.material.diffuseColor = new BABYLON.Color3(0, 0, 0);
    this.material.specularColor = new BABYLON.Color3(0, 0, 0);
    this.material.disableLighting = true;
    this.material.backFaceCulling = false;
    this.material.disableDepthWrite = true;
    this.material.fogEnabled = false;
    this.material.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
    this.material.alphaMode = BABYLON.Constants.ALPHA_COMBINE;
    this.material.depthFunction = depthTest ? BABYLON.Constants.LEQUAL : BABYLON.Constants.ALWAYS;

    this.mesh = BABYLON.MeshBuilder.CreatePlane(name, { size: 1 }, scene);
    this.mesh.material = this.material;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.receiveShadows = false;
    // Sorting offset only (a few mm toward the camera per layer).
    this.mesh.position.z = -0.004 * layer;
    this.mesh.computeWorldMatrix(true);
    this.mesh.getBoundingInfo();
    this.mesh.freezeWorldMatrix();
    this.mesh.doNotSyncBoundingInfo = true;

    this.matrices = new Float32Array(this.capacity * 16);
    this.colors = new Float32Array(this.capacity * 4);
    this.mesh.thinInstanceSetBuffer("matrix", this.matrices, 16, false);
    this.mesh.thinInstanceSetBuffer("color", this.colors, 4, false);
    // Keep one degenerate instance alive so the mesh never flips shader variants.
    this.mesh.thinInstanceCount = 1;
    this.mesh.isVisible = false;
  }

  public begin(): void {
    this.count = 0;
  }

  /** Queue one sprite. Returns false when the batch is full (sprite dropped). */
  public push(
    x: number,
    y: number,
    z: number,
    angle: number,
    length: number,
    width: number,
    r: number,
    g: number,
    b: number,
    a: number
  ): boolean {
    if (this.count >= this.capacity) return false;
    if (length <= 0.0001 || width <= 0.0001 || a <= 0.002) return true;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const m = this.matrices;
    const o = this.count * 16;
    // Instance matrices are local to the (z-offset) batch mesh.
    const lz = z - this.mesh.position.z;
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
    m[o + 14] = lz;
    m[o + 15] = 1;
    const k = this.count * 4;
    this.colors[k] = r;
    this.colors[k + 1] = g;
    this.colors[k + 2] = b;
    this.colors[k + 3] = Math.min(1, a);
    this.count++;
    return true;
  }

  /** A bar from (x0,y0) to (x1,y1) of the given width (ends are square). */
  public pushSegment(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z: number,
    width: number,
    r: number,
    g: number,
    b: number,
    a: number
  ): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.0001) return true;
    return this.push((x0 + x1) * 0.5, (y0 + y1) * 0.5, z, Math.atan2(dy, dx), len, width, r, g, b, a);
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
