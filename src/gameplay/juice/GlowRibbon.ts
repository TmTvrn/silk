import * as BABYLON from "@babylonjs/core";

/**
 * A flat, additive, unlit ribbon in the XY gameplay plane.
 *
 * Each control point carries its own half-width and colour, so the same primitive draws
 * a soft glow sheath around the tether and a tapered, fading motion trail. The band
 * texture is a procedural soft falloff across the ribbon width (bright spine, dark edges),
 * so the result reads as light rather than as flat geometry.
 */
const BAND_W = 4;
const BAND_H = 64;

function buildBandPixels(hardness: number): Uint8Array {
  const data = new Uint8Array(BAND_W * BAND_H * 4);
  for (let y = 0; y < BAND_H; y++) {
    const v = (y / (BAND_H - 1)) * 2.0 - 1.0;
    const spine = Math.exp(-v * v * hardness);
    const halo = Math.max(0, 1.0 - Math.abs(v)) * 0.35;
    const b = Math.round(Math.min(1, spine + halo) * 255);
    for (let x = 0; x < BAND_W; x++) {
      const i = (y * BAND_W + x) * 4;
      data[i] = b;
      data[i + 1] = b;
      data[i + 2] = b;
      data[i + 3] = b;
    }
  }
  return data;
}

export class GlowRibbon {
  public readonly maxPoints: number;
  private readonly mesh: BABYLON.Mesh;
  private readonly material: BABYLON.StandardMaterial;
  private readonly texture: BABYLON.RawTexture;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly pz: Float32Array;
  private readonly hw: Float32Array;
  private readonly cr: Float32Array;
  private readonly cg: Float32Array;
  private readonly cb: Float32Array;
  private count = 0;

  /**
   * @param hardness Falloff sharpness across the ribbon width (higher = crisper spine).
   * @param overlay When true the ribbon ignores the depth buffer (drawn over actors).
   */
  constructor(
    name: string,
    scene: BABYLON.Scene,
    maxPoints: number,
    hardness = 9.0,
    overlay = false
  ) {
    this.maxPoints = Math.max(2, maxPoints);
    const n = this.maxPoints;

    this.px = new Float32Array(n);
    this.py = new Float32Array(n);
    this.pz = new Float32Array(n);
    this.hw = new Float32Array(n);
    this.cr = new Float32Array(n);
    this.cg = new Float32Array(n);
    this.cb = new Float32Array(n);

    this.positions = new Float32Array(n * 2 * 3);
    this.colors = new Float32Array(n * 2 * 4);
    const uvs = new Float32Array(n * 2 * 2);
    const indices: number[] = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
      if (i < n - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    this.texture = BABYLON.RawTexture.CreateRGBATexture(
      buildBandPixels(hardness),
      BAND_W,
      BAND_H,
      scene,
      false,
      false,
      BABYLON.Texture.BILINEAR_SAMPLINGMODE
    );
    this.texture.name = `${name}_band`;
    this.texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
    this.texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;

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

    this.mesh = new BABYLON.Mesh(name, scene);
    const vd = new BABYLON.VertexData();
    vd.positions = this.positions;
    vd.uvs = uvs;
    vd.colors = this.colors;
    vd.indices = indices;
    vd.applyToMesh(this.mesh, true);
    this.mesh.material = this.material;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.receiveShadows = false;
    this.mesh.hasVertexAlpha = false;
    this.mesh.isVisible = false;
  }

  public begin(): void {
    this.count = 0;
  }

  public get size(): number {
    return this.count;
  }

  public addPoint(
    x: number,
    y: number,
    z: number,
    halfWidth: number,
    r: number,
    g: number,
    b: number
  ): void {
    if (this.count >= this.maxPoints) return;
    const i = this.count++;
    this.px[i] = x;
    this.py[i] = y;
    this.pz[i] = z;
    this.hw[i] = halfWidth;
    this.cr[i] = r;
    this.cg[i] = g;
    this.cb[i] = b;
  }

  /**
   * Upload the queued points. With `closed`, the first and last points are treated as
   * neighbours (seamless loops such as shock rings; repeat the first point at the end).
   */
  public end(closed = false): void {
    const n = this.count;
    if (n < 2) {
      this.mesh.isVisible = false;
      return;
    }
    const pos = this.positions;
    const col = this.colors;
    for (let i = 0; i < this.maxPoints; i++) {
      const j = i < n ? i : n - 1;
      let prev = j > 0 ? j - 1 : j;
      let next = j < n - 1 ? j + 1 : j;
      if (closed && n > 3) {
        if (j === 0) prev = n - 2;
        if (j === n - 1) next = 1;
      }
      let tx = this.px[next] - this.px[prev];
      let ty = this.py[next] - this.py[prev];
      const tl = Math.sqrt(tx * tx + ty * ty);
      if (tl > 1e-5) {
        tx /= tl;
        ty /= tl;
      } else {
        tx = 1;
        ty = 0;
      }
      // Perpendicular in the XY plane.
      const w = i < n ? this.hw[j] : 0;
      const nx = -ty * w;
      const ny = tx * w;
      const o = i * 6;
      pos[o] = this.px[j] + nx;
      pos[o + 1] = this.py[j] + ny;
      pos[o + 2] = this.pz[j];
      pos[o + 3] = this.px[j] - nx;
      pos[o + 4] = this.py[j] - ny;
      pos[o + 5] = this.pz[j];

      const c = i * 8;
      const r = i < n ? this.cr[j] : 0;
      const g = i < n ? this.cg[j] : 0;
      const b = i < n ? this.cb[j] : 0;
      col[c] = r;
      col[c + 1] = g;
      col[c + 2] = b;
      col[c + 3] = 1;
      col[c + 4] = r;
      col[c + 5] = g;
      col[c + 6] = b;
      col[c + 7] = 1;
    }
    this.mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos, false, false);
    this.mesh.updateVerticesData(BABYLON.VertexBuffer.ColorKind, col, false, false);
    this.mesh.isVisible = true;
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
