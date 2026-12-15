import * as BABYLON from "@babylonjs/core";

/**
 * Thin, alpha-blended (not additive) line strips in the XY gameplay plane, for silk fibres.
 *
 * One mesh, one draw call for up to `maxStrips` independent strips of up to `maxPoints`
 * points each. Every point carries its own half-width and RGBA colour (RGB may exceed 1.0
 * to feed the bloom pass). A procedural band texture gives each strip an opaque centre and
 * a soft, anti-aliased edge, so a 1-2 px fibre reads as a clean thread instead of a jagged
 * quad. All buffers are preallocated: begin/addPoint/end never allocate.
 */
const BAND_W = 4;
const BAND_H = 32;

function buildBandPixels(): Uint8Array {
  const data = new Uint8Array(BAND_W * BAND_H * 4);
  for (let y = 0; y < BAND_H; y++) {
    const v = Math.abs((y / (BAND_H - 1)) * 2.0 - 1.0);
    const a = Math.round(Math.max(0, Math.min(1, (1.0 - v) * 2.4)) * 255);
    for (let x = 0; x < BAND_W; x++) {
      const i = (y * BAND_W + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = a;
    }
  }
  return data;
}

export class TetherStrandRibbons {
  public readonly maxStrips: number;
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
  private readonly ca: Float32Array;
  private readonly counts: Int32Array;
  private strip = -1;

  constructor(name: string, scene: BABYLON.Scene, maxStrips: number, maxPoints: number) {
    this.maxStrips = Math.max(1, maxStrips);
    this.maxPoints = Math.max(2, maxPoints);
    const total = this.maxStrips * this.maxPoints;

    this.px = new Float32Array(total);
    this.py = new Float32Array(total);
    this.pz = new Float32Array(total);
    this.hw = new Float32Array(total);
    this.cr = new Float32Array(total);
    this.cg = new Float32Array(total);
    this.cb = new Float32Array(total);
    this.ca = new Float32Array(total);
    this.counts = new Int32Array(this.maxStrips);

    this.positions = new Float32Array(total * 2 * 3);
    this.colors = new Float32Array(total * 2 * 4);
    const uvs = new Float32Array(total * 2 * 2);
    const indices: number[] = [];
    for (let s = 0; s < this.maxStrips; s++) {
      for (let i = 0; i < this.maxPoints; i++) {
        const p = s * this.maxPoints + i;
        const u = i / (this.maxPoints - 1);
        uvs[p * 4] = u;
        uvs[p * 4 + 1] = 0;
        uvs[p * 4 + 2] = u;
        uvs[p * 4 + 3] = 1;
        if (i < this.maxPoints - 1) {
          const a = p * 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }

    this.texture = BABYLON.RawTexture.CreateRGBATexture(
      buildBandPixels(),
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
    this.texture.hasAlpha = true;

    this.material = new BABYLON.StandardMaterial(`${name}_mat`, scene);
    this.material.opacityTexture = this.texture;
    this.material.emissiveColor = new BABYLON.Color3(1, 1, 1);
    this.material.diffuseColor = new BABYLON.Color3(0, 0, 0);
    this.material.specularColor = new BABYLON.Color3(0, 0, 0);
    this.material.disableLighting = true;
    this.material.backFaceCulling = false;
    this.material.disableDepthWrite = true;
    this.material.fogEnabled = false;
    this.material.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
    this.material.alphaMode = BABYLON.Constants.ALPHA_COMBINE;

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
    this.mesh.hasVertexAlpha = true;
    this.mesh.isVisible = false;
  }

  public begin(): void {
    this.strip = -1;
    this.counts.fill(0);
  }

  /** Start a new strip; returns false when every strip is in use. */
  public beginStrip(): boolean {
    if (this.strip + 1 >= this.maxStrips) return false;
    this.strip++;
    this.counts[this.strip] = 0;
    return true;
  }

  public addPoint(
    x: number,
    y: number,
    z: number,
    halfWidth: number,
    r: number,
    g: number,
    b: number,
    a: number
  ): void {
    const s = this.strip;
    if (s < 0) return;
    const n = this.counts[s];
    if (n >= this.maxPoints) return;
    const i = s * this.maxPoints + n;
    this.px[i] = x;
    this.py[i] = y;
    this.pz[i] = z;
    this.hw[i] = halfWidth;
    this.cr[i] = r;
    this.cg[i] = g;
    this.cb[i] = b;
    this.ca[i] = a;
    this.counts[s] = n + 1;
  }

  public end(): void {
    const pos = this.positions;
    const col = this.colors;
    let any = false;
    for (let s = 0; s < this.maxStrips; s++) {
      const n = s <= this.strip ? this.counts[s] : 0;
      const base = s * this.maxPoints;
      if (n < 2) {
        // Unused strip: collapse to a degenerate point (no pixels).
        for (let i = 0; i < this.maxPoints; i++) {
          const o = (base + i) * 6;
          pos[o] = pos[o + 1] = pos[o + 2] = pos[o + 3] = pos[o + 4] = pos[o + 5] = 0;
          const c = (base + i) * 8;
          col[c + 3] = 0;
          col[c + 7] = 0;
        }
        continue;
      }
      any = true;
      for (let i = 0; i < this.maxPoints; i++) {
        // Padding points past the strip's end repeat its last point at zero width.
        const live = i < n;
        const j = base + (live ? i : n - 1);
        const prev = live && i > 0 ? j - 1 : j;
        const next = live && i < n - 1 ? j + 1 : j;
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
        const w = live ? this.hw[j] : 0;
        const nx = -ty * w;
        const ny = tx * w;
        const o = (base + i) * 6;
        pos[o] = this.px[j] + nx;
        pos[o + 1] = this.py[j] + ny;
        pos[o + 2] = this.pz[j];
        pos[o + 3] = this.px[j] - nx;
        pos[o + 4] = this.py[j] - ny;
        pos[o + 5] = this.pz[j];
        const c = (base + i) * 8;
        const a = live ? this.ca[j] : 0;
        col[c] = this.cr[j];
        col[c + 1] = this.cg[j];
        col[c + 2] = this.cb[j];
        col[c + 3] = a;
        col[c + 4] = this.cr[j];
        col[c + 5] = this.cg[j];
        col[c + 6] = this.cb[j];
        col[c + 7] = a;
      }
    }
    if (!any) {
      this.mesh.isVisible = false;
      return;
    }
    this.mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos, false, false);
    this.mesh.updateVerticesData(BABYLON.VertexBuffer.ColorKind, col, false, false);
    this.mesh.isVisible = true;
  }

  public clear(): void {
    this.strip = -1;
    this.mesh.isVisible = false;
  }

  public dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}
