import * as BABYLON from "@babylonjs/core";

/**
 * Procedural, per-scene cached glow textures shared by the character factories
 * (hero halo, Weaver berserk aura, health-bug glow). Generated on a canvas once,
 * never fetched.
 */
interface GlowTextureSet {
  softGlow: BABYLON.DynamicTexture;
  haloRing: BABYLON.DynamicTexture;
}

const glowCache = new WeakMap<BABYLON.Scene, GlowTextureSet>();

function paintSoftGlow(ctx: CanvasRenderingContext2D, size: number): void {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "rgb(0,0,0)";
  ctx.fillRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, "rgb(255,255,255)");
  grad.addColorStop(0.18, "rgb(190,190,190)");
  grad.addColorStop(0.45, "rgb(70,70,70)");
  grad.addColorStop(0.75, "rgb(14,14,14)");
  grad.addColorStop(1.0, "rgb(0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
}

function paintHaloRing(ctx: CanvasRenderingContext2D, size: number): void {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "rgb(0,0,0)";
  ctx.fillRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, "rgb(0,0,0)");
  grad.addColorStop(0.52, "rgb(10,10,10)");
  grad.addColorStop(0.7, "rgb(120,120,120)");
  grad.addColorStop(0.78, "rgb(255,255,255)");
  grad.addColorStop(0.86, "rgb(110,110,110)");
  grad.addColorStop(0.97, "rgb(0,0,0)");
  grad.addColorStop(1.0, "rgb(0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
}

function createTexture(
  scene: BABYLON.Scene,
  name: string,
  painter: (ctx: CanvasRenderingContext2D, size: number) => void
): BABYLON.DynamicTexture {
  const size = 128;
  const tex = new BABYLON.DynamicTexture(name, { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  painter(ctx, size);
  tex.update();
  tex.getAlphaFromRGB = true;
  tex.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
  return tex;
}

function getSet(scene: BABYLON.Scene): GlowTextureSet {
  let set = glowCache.get(scene);
  if (!set) {
    set = {
      softGlow: createTexture(scene, "character_soft_glow_tex", paintSoftGlow),
      haloRing: createTexture(scene, "character_halo_ring_tex", paintHaloRing)
    };
    glowCache.set(scene, set);
  }
  return set;
}

export function getCharacterSoftGlowTexture(scene: BABYLON.Scene): BABYLON.DynamicTexture {
  return getSet(scene).softGlow;
}

export function getCharacterHaloRingTexture(scene: BABYLON.Scene): BABYLON.DynamicTexture {
  return getSet(scene).haloRing;
}

/**
 * Additive, unlit glow material. The gradient drives opacity (luminance), the tint is
 * the emissive colour, and `alpha` acts as intensity under ALPHA_ADD. The forced
 * alpha-blend mode keeps these meshes out of the shadow map.
 */
export function createCharacterGlowMaterial(
  name: string,
  scene: BABYLON.Scene,
  texture: BABYLON.BaseTexture,
  color: BABYLON.Color3,
  alpha: number
): BABYLON.StandardMaterial {
  const mat = new BABYLON.StandardMaterial(name, scene);
  mat.disableLighting = true;
  mat.diffuseColor.set(0, 0, 0);
  mat.specularColor.set(0, 0, 0);
  mat.opacityTexture = texture;
  mat.emissiveColor.copyFrom(color);
  mat.alpha = alpha;
  mat.alphaMode = BABYLON.Engine.ALPHA_ADD;
  mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
  mat.backFaceCulling = false;
  mat.disableDepthWrite = true;
  mat.fogEnabled = false;
  return mat;
}

/** Deterministic PRNG so procedural character geometry never consumes Math.random. */
export function createCharacterRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
