import * as BABYLON from "@babylonjs/core";
import { ARENA_LAYER_TILE, ArenaPaintedTextureSet } from "../scene/ArenaPaintedTextures";

/**
 * Layered, single-pass shaft atmosphere.
 *
 * One camera-locked backdrop plane (just behind the play slab) composites, in
 * a single fragment pass and with true perspective parallax:
 *   abyss gradient + teal haze column -> far rib spires -> drifting fog ->
 *   slow far motes -> mid lair structure (orb web, hanging silk) -> patchy
 *   fog -> volumetric god rays -> near back-wall structure (buttresses,
 *   girders) -> light-catching silk strands + dew -> dust motes -> actor
 *   light bleed (Weaver hue, hero halo) -> death-flash ring.
 * The side walls and their ledges use a matching shader so berserk tint,
 * fog and flash read as one lighting environment.
 *
 * It is purely visual: no physics, no gameplay state. ParallaxScrollSystem
 * feeds scroll/camera via sync(); LightingSystem feeds mood via setMood() etc.
 */

/** Backdrop plane depth (world z). Walls extend to WALL_BACK_Z so they clip it cleanly. */
const PLANE_Z = 6.0;
const WALL_FRONT_Z = -2.0;
const WALL_BACK_Z = 6.5;
const WALL_INNER_X = 15.0;
const WALL_THICKNESS = 2.0;
const RIB_SPACING = 14.0;
const RIB_PATTERN = 10;
const RIB_PERIOD = RIB_SPACING * RIB_PATTERN;
const TICK_PERIOD = 3.0;
const SCROLL_WRAP = 4096.0;

const BACKDROP_VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec2 vLocal;
void main(void) {
  vLocal = position.xy;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
`;

const NOISE_FUNCS = `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm2(vec2 p) {
  return vnoise(p) * 0.62 + vnoise(p * 2.07 + vec2(17.1, 3.7)) * 0.38;
}
`;

const BACKDROP_FRAGMENT = `
precision highp float;
varying vec2 vLocal;
uniform float uViewHalfH;
uniform float uTime;
uniform vec4 uScroll;
uniform vec3 uDeep;
uniform vec3 uHaze;
uniform vec3 uRim;
uniform vec3 uRay;
uniform vec3 uGlow;
uniform vec3 uEmber;
uniform vec3 uSilk;
uniform vec3 uMoteFar;
uniform vec4 uMood;
uniform vec4 uFlash;
uniform vec3 uFlashColor;
uniform vec4 uWeaverGlow;
uniform vec3 uWeaverGlowColor;
uniform vec4 uHeroGlow;
uniform sampler2D uNearTex;
uniform sampler2D uMidTex;
uniform sampler2D uFarTex;
uniform sampler2D uSilkTex;
${NOISE_FUNCS}
void main(void) {
  float ny = clamp(vLocal.y / uViewHalfH, -1.0, 1.0);
  float t = ny * 0.5 + 0.5;
  float nx = vLocal.x / 15.0;
  float u = clamp(vLocal.x / 30.0 + 0.5, 0.0, 1.0);
  float danger = uMood.x;
  // Berserk red lives at the shaft edges (walls, buttresses), in the far
  // layers and in the god rays; the centre play space keeps a dark, low
  // saturation value range so red/orange gameplay cues still pop.
  float edgeX = smoothstep(0.3, 0.95, abs(nx));
  float centreKeep = mix(1.0, 0.3 + 0.7 * edgeX, danger);

  vec2 nearUV = vec2(u, vLocal.y / ${ARENA_LAYER_TILE.NEAR.toFixed(1)} + uScroll.x);
  vec2 midUV = vec2(u, vLocal.y / ${ARENA_LAYER_TILE.MID.toFixed(1)} + uScroll.y);

  // Death-flash geometry: an expanding ring of light that frames the break-up.
  // There is no hot core: the Weaver's own area stays dark so its parts read.
  vec2 fd = vLocal - uFlash.xy;
  float fdist = length(fd);
  float rq = (fdist - uFlash.w) / 2.5;
  float ring = exp(-rq * rq) * uFlash.z;
  float flashReach = exp(-fdist * fdist / 700.0) * uFlash.z;

  // Abyss: deep violet-black below, teal haze column lit from the shaft opening.
  float column = exp(-nx * nx * 1.8);
  vec3 col = mix(uDeep, uHaze * 0.5, smoothstep(-0.15, 1.05, t));
  col += uHaze * column * (0.1 + 0.6 * t * t);
  col += uEmber * danger * (edgeX * (0.45 + 0.55 * (1.0 - t)) + (1.0 - t) * (1.0 - t) * 0.12);
  vec3 fogCol = mix(uDeep * 1.5, uHaze * 0.9, 0.25 + 0.75 * t);

  // Far rib spires (heavy aerial perspective); in berserk they smoulder.
  vec4 farS = texture2D(uFarTex, vec2(u, vLocal.y / ${ARENA_LAYER_TILE.FAR.toFixed(1)} + uScroll.z));
  vec3 farCol = mix(uDeep * 2.0, uHaze * 0.6, farS.r) + uRim * farS.g * 0.12;
  farCol = mix(farCol, fogCol, 0.5);
  farCol += uEmber * danger * (0.35 + 0.65 * farS.r) * (0.7 + 0.5 * edgeX);
  col = mix(col, farCol, farS.a * 0.85);

  float fogA = fbm2(vec2(vLocal.x * 0.065 + uTime * 0.018, (vLocal.y + uScroll.w * 0.5) * 0.045 - uTime * 0.006));
  col = mix(col, fogCol, (0.12 + 0.38 * fogA) * (0.35 + 0.65 * t) * 0.55);

  // Slow motes drifting up in front of the far layers (behind mid / near).
  vec2 fp = vec2(vLocal.x * 0.3, (vLocal.y + uScroll.w * 0.3) * 0.3 - uTime * 0.03);
  vec2 fcell = floor(fp);
  vec2 ff = fract(fp);
  float fh = hash12(fcell + 19.7);
  vec2 fc = vec2(hash12(fcell + 5.3), hash12(fcell + 9.1)) * 0.5 + 0.25;
  fc += 0.16 * vec2(sin(uTime * 0.21 + fh * 6.28), cos(uTime * 0.17 + fh * 5.1));
  float farMote = step(0.74, fh) * smoothstep(0.1, 0.015, length(ff - fc));
  farMote *= 0.55 + 0.45 * sin(uTime * 0.9 + fh * 25.0);
  col += uMoteFar * farMote * (0.4 + 0.6 * t);

  // Volumetric light shafts fanning down from the opening above.
  vec2 src = vec2(-2.5, uViewHalfH * 1.85);
  vec2 dr = vLocal - src;
  float ang = atan(dr.x, -dr.y);
  float rays = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float c = -0.21 + fi * 0.135 + 0.018 * sin(uTime * 0.11 + fi * 2.3);
    float w = 0.022 + 0.014 * fract(fi * 0.618 + 0.35);
    float q = (ang - c) / w;
    float flick = 0.65 + 0.35 * sin(uTime * (0.27 + fi * 0.06) + fi * 1.9);
    rays += (exp(-q * q) + exp(-q * q * 0.12) * 0.28) * flick;
  }
  float rayDust = 0.55 + 0.45 * fbm2(vec2(ang * 38.0, length(dr) * 0.07 - uTime * 0.05));
  rays *= smoothstep(-1.15, 0.85, ny) * rayDust * uMood.w;

  // Mid lair structure.
  vec4 midS = texture2D(uMidTex, midUV);
  vec3 midCol = mix(uDeep * 0.8, uDeep * 1.6 + uHaze * 0.22, midS.r);
  midCol += (uRim * midS.g * 0.3 + uGlow * midS.b * 0.35) * centreKeep;
  midCol = mix(midCol, fogCol, 0.25);
  col = mix(col, midCol, midS.a);

  // Mid silk (giant orb web, hanging threads) catches the light shafts.
  float silkM = texture2D(uSilkTex, midUV).g;
  float midGlide = pow(0.5 + 0.5 * sin(vLocal.y * 0.21 + vLocal.x * 0.8 - uTime * 0.7), 10.0);
  float midSilkKeep = mix(1.0, 0.55 + 0.45 * edgeX, danger);
  col += uSilk * silkM * (0.03 + rays * 0.38 + midGlide * 0.16 + ring * 0.6) * 0.5 * midSilkKeep;

  float fogB = fbm2(vec2(vLocal.x * 0.11 - uTime * 0.03, (vLocal.y + uScroll.w * 0.8) * 0.07) + vec2(7.3, 1.9));
  col = mix(col, fogCol, smoothstep(0.5, 0.95, fogB) * 0.2);

  // Near back-wall structure: dark silhouettes, rim-lit edges, lichen.
  vec4 nearS = texture2D(uNearTex, nearUV);
  vec3 nearCol = mix(uDeep * 0.55, uDeep * 2.4 + uHaze * 0.15, nearS.r) * (0.75 + 0.45 * t);
  nearCol += uRim * nearS.g * (0.3 + 0.35 * t + rays * 1.2) * centreKeep;
  float lichenPulse = 0.75 + 0.25 * sin(uTime * 1.4 + vLocal.y * 0.6 + vLocal.x * 0.3);
  nearCol += uGlow * nearS.b * lichenPulse * centreKeep;
  nearCol += uRay * rays * nearS.r * 0.3;
  col = mix(col, nearCol, nearS.a);

  col += uRay * rays * (1.0 - nearS.a * 0.5);

  // Near silk strands: light slides down them, and they flare where a light
  // shaft (or the death-flash ring) crosses. Dew beads twinkle on them.
  vec4 silkN = texture2D(uSilkTex, nearUV);
  float nearGlide = pow(0.5 + 0.5 * sin(vLocal.y * 0.3 - uTime * 0.85 + u * 37.0), 12.0);
  col += uSilk * silkN.r * (0.07 + rays * 0.8 + nearGlide * 0.4 + ring * 0.8);
  float dew = 0.5 + 0.5 * sin(uTime * 2.1 + vLocal.y * 3.7 + vLocal.x * 5.3);
  col += uSilk * silkN.b * dew * dew * (0.15 + rays * 1.4 + ring * 1.2);

  // Dust motes drifting with the shaft, catching the light shafts.
  vec2 mp = vec2(vLocal.x, vLocal.y + uScroll.w * 0.9) * 0.45;
  vec2 cell = floor(mp);
  vec2 cf = fract(mp);
  float h = hash12(cell);
  vec2 mc = vec2(hash12(cell + 3.1), hash12(cell + 7.7)) * 0.6 + 0.2;
  mc += 0.12 * vec2(sin(uTime * 0.5 + h * 6.28), cos(uTime * 0.37 + h * 4.1));
  float md = length(cf - mc);
  float mote = step(0.86, h) * smoothstep(0.08, 0.0, md) * (0.55 + 0.45 * sin(uTime * 1.6 + h * 40.0));
  col += (uRay * 0.9 + uHaze * 0.4) * mote * (0.3 + rays * 1.5);

  // Actor light bleed onto the backdrop (hero halo stays cool in every mood).
  vec2 wd = vLocal - uWeaverGlow.xy;
  col += uWeaverGlowColor * uWeaverGlow.z * exp(-dot(wd, wd) / (uWeaverGlow.w * uWeaverGlow.w)) * (1.0 + nearS.g);
  vec2 hd = vLocal - uHeroGlow.xy;
  col += vec3(0.085, 0.17, 0.2) * uHeroGlow.z * exp(-dot(hd, hd) / (uHeroGlow.w * uHeroGlow.w));

  // Flash: the ring front lights the architecture it sweeps over (edges catch
  // it hardest); open air only gets a faint band. The Weaver's own area is
  // pushed slightly darker so its breaking parts silhouette against the shaft.
  float catchLit = 0.12 + nearS.g * 1.4 + nearS.r * nearS.a * 0.3;
  col += uFlashColor * (ring * catchLit + flashReach * nearS.g * nearS.a * 0.22);
  col *= 1.0 - min(0.4, uFlash.z * 0.45) * exp(-fdist * fdist / 45.0);

  // Low-HP: red pulse creeping in from the edges.
  float edge = smoothstep(0.45, 1.0, max(abs(nx), abs(ny)));
  col = mix(col, col * vec3(1.7, 0.6, 0.6) + vec3(0.012, 0.0, 0.002), uMood.y * edge * 0.7);

  // Player death: dusky and rose-tinted, but the shaft stays recognisable.
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 mourn = mix(col, vec3(lum * 1.25, lum * 0.72, lum * 0.84), 0.7) * 0.72;
  col = mix(col, mourn, uMood.z);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;

const WALL_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vWorld;
varying vec3 vNormalW;
void main(void) {
  vec4 wp = world * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormalW = normal;
  gl_Position = viewProjection * wp;
}
`;

const WALL_FRAGMENT = `
precision highp float;
varying vec3 vWorld;
varying vec3 vNormalW;
uniform sampler2D uWallTex;
uniform float uCamY;
uniform float uViewHalfH0;
uniform float uWallScroll;
uniform float uTrim;
uniform vec3 uDeep;
uniform vec3 uHaze;
uniform vec3 uRim;
uniform vec3 uEmber;
uniform vec4 uMood;
uniform vec4 uFlashWorld;
uniform vec3 uFlashColor;
void main(void) {
  float side = step(0.5, abs(vNormalW.x));
  float depthT = clamp((vWorld.z - (${WALL_FRONT_Z.toFixed(1)})) / ${(WALL_BACK_Z - WALL_FRONT_Z).toFixed(1)}, 0.0, 1.0);
  float rel = vWorld.y - uCamY;
  float ny = clamp(rel / uViewHalfH0, -1.0, 1.0);
  float t = ny * 0.5 + 0.5;

  vec3 c;
  if (uTrim > 0.5) {
    // Ledges: lit tops, mid sides, dark undersides.
    float up = clamp(vNormalW.y, 0.0, 1.0);
    float down = clamp(-vNormalW.y, 0.0, 1.0);
    c = uDeep * 1.8 + uHaze * 0.08;
    c = mix(c, uRim * 0.3 + uHaze * 0.25, up);
    c = mix(c, uDeep * 0.35, down);
    c *= mix(1.3, 0.65, depthT);
  } else {
    vec4 tx = texture2D(uWallTex, vec2(depthT, rel / ${ARENA_LAYER_TILE.WALL.toFixed(1)} + uWallScroll));
    c = mix(uDeep * 0.9, uDeep * 2.6 + uHaze * 0.12, tx.r);
    c *= mix(1.35, 0.6, depthT);
    c += uRim * tx.g * (0.12 + 0.18 * t) * (1.0 - depthT * 0.7);
    c += uRim * 0.32 * exp(-(vWorld.z - (${WALL_FRONT_Z.toFixed(1)})) * 5.0) * side;
    c *= mix(0.55, 1.0, side);
  }
  vec3 fogCol = mix(uDeep * 1.5, uHaze * 0.8, 0.25 + 0.7 * t);
  c = mix(c, fogCol, depthT * depthT * 0.6);
  // Berserk: the walls are the shaft's edges, so they carry the ember glow
  // along their whole height (strongest low and towards the back).
  c += uEmber * uMood.x * (0.3 + 0.45 * (1.0 - t)) * (0.6 + 0.4 * depthT);

  // Death flash: the expanding ring front sweeps across the wall faces.
  vec2 fd = vWorld.xy - uFlashWorld.xy;
  float fq = (length(fd) - uFlashWorld.w) / 2.6;
  c += uFlashColor * uFlashWorld.z * (exp(-fq * fq) * 0.32 + exp(-dot(fd, fd) / 500.0) * 0.06);

  c = mix(c, c * vec3(1.6, 0.6, 0.6), uMood.y * 0.3);
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec3 mourn = mix(c, vec3(lum * 1.25, lum * 0.72, lum * 0.84), 0.7) * 0.72;
  c = mix(c, mourn, uMood.z);
  gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
}
`;

interface Palette {
  deep: BABYLON.Color3;
  haze: BABYLON.Color3;
  rim: BABYLON.Color3;
  ray: BABYLON.Color3;
  glow: BABYLON.Color3;
  ember: BABYLON.Color3;
  silk: BABYLON.Color3;
  moteFar: BABYLON.Color3;
  tick: BABYLON.Color3;
}

// Linear-space palettes. Calm: violet-black + cool teal haze. Danger keeps the
// centre (deep / haze) dark and low-saturation; the red lives in rim, rays,
// lichen and ember, which the shaders concentrate at the edges and far layers.
const CALM: Palette = {
  deep: new BABYLON.Color3(0.006, 0.004, 0.014),
  haze: new BABYLON.Color3(0.045, 0.095, 0.115),
  rim: new BABYLON.Color3(0.1, 0.22, 0.24),
  ray: new BABYLON.Color3(0.07, 0.115, 0.125),
  glow: new BABYLON.Color3(0.0, 0.075, 0.11),
  ember: new BABYLON.Color3(0.0, 0.0, 0.0),
  silk: new BABYLON.Color3(0.15, 0.21, 0.22),
  moteFar: new BABYLON.Color3(0.03, 0.06, 0.07),
  // Wall decor only: a subdued teal inlay, well below gameplay brightness.
  tick: new BABYLON.Color3(0.04, 0.17, 0.215)
};

const DANGER: Palette = {
  deep: new BABYLON.Color3(0.011, 0.004, 0.008),
  haze: new BABYLON.Color3(0.046, 0.03, 0.04),
  rim: new BABYLON.Color3(0.26, 0.075, 0.03),
  ray: new BABYLON.Color3(0.13, 0.035, 0.012),
  glow: new BABYLON.Color3(0.16, 0.04, 0.0),
  ember: new BABYLON.Color3(0.15, 0.03, 0.008),
  silk: new BABYLON.Color3(0.2, 0.085, 0.05),
  moteFar: new BABYLON.Color3(0.07, 0.025, 0.012),
  tick: new BABYLON.Color3(0.18, 0.045, 0.015)
};

const registry = new WeakMap<BABYLON.Scene, ArenaAtmosphere>();

export class ArenaAtmosphere {
  public static forScene(scene: BABYLON.Scene): ArenaAtmosphere | undefined {
    return registry.get(scene);
  }

  private readonly backdrop: BABYLON.Mesh;
  private readonly backdropMat: BABYLON.ShaderMaterial;
  private readonly wallMat: BABYLON.ShaderMaterial;
  private readonly trimMat: BABYLON.ShaderMaterial;
  private readonly tickMat: BABYLON.StandardMaterial;
  private readonly walls: BABYLON.Mesh[];
  private readonly ribs: BABYLON.Mesh[];
  private readonly ticks: BABYLON.Mesh[];

  // Shared uniform objects (ShaderMaterial keeps references; we mutate in place).
  private readonly uScroll = new BABYLON.Vector4(0, 0, 0, 0);
  private readonly uMood = new BABYLON.Vector4(0, 0, 0, 1);
  private readonly uFlash = new BABYLON.Vector4(0, 0, 0, 0);
  private readonly uFlashWorld = new BABYLON.Vector4(0, 0, 0, 0);
  private readonly uWeaverGlow = new BABYLON.Vector4(0, 40, 0, 9);
  private readonly uHeroGlow = new BABYLON.Vector4(0, 0, 0, 3.4);
  private readonly cDeep = CALM.deep.clone();
  private readonly cHaze = CALM.haze.clone();
  private readonly cRim = CALM.rim.clone();
  private readonly cRay = CALM.ray.clone();
  private readonly cGlow = CALM.glow.clone();
  private readonly cEmber = CALM.ember.clone();
  private readonly cSilk = CALM.silk.clone();
  private readonly cMoteFar = CALM.moteFar.clone();
  private readonly cFlash = new BABYLON.Color3(1.0, 0.82, 0.5);
  private readonly cWeaverGlow = new BABYLON.Color3(0.02, 0.015, 0.045);

  private camY = 14.0;
  private planeDist = 44.0;
  private viewHalfH = 33.0;

  constructor(
    private readonly scene: BABYLON.Scene,
    private readonly textures: ArenaPaintedTextureSet
  ) {
    // ---- backdrop ----
    this.backdrop = BABYLON.MeshBuilder.CreatePlane(
      "arenaAtmosphereBackdrop",
      { width: 42, height: 120 },
      scene
    );
    this.backdrop.position.set(0, this.camY, PLANE_Z);
    this.backdrop.isPickable = false;
    this.backdrop.alwaysSelectAsActiveMesh = true;
    this.backdrop.doNotSyncBoundingInfo = true;

    this.backdropMat = new BABYLON.ShaderMaterial(
      "arenaAtmosphereMat",
      scene,
      { vertexSource: BACKDROP_VERTEX, fragmentSource: BACKDROP_FRAGMENT },
      {
        attributes: ["position"],
        uniforms: [
          "worldViewProjection",
          "uViewHalfH",
          "uTime",
          "uScroll",
          "uDeep",
          "uHaze",
          "uRim",
          "uRay",
          "uGlow",
          "uEmber",
          "uSilk",
          "uMoteFar",
          "uMood",
          "uFlash",
          "uFlashColor",
          "uWeaverGlow",
          "uWeaverGlowColor",
          "uHeroGlow"
        ],
        samplers: ["uNearTex", "uMidTex", "uFarTex", "uSilkTex"]
      }
    );
    this.backdropMat.backFaceCulling = false;
    this.backdropMat.setTexture("uNearTex", textures.near);
    this.backdropMat.setTexture("uMidTex", textures.mid);
    this.backdropMat.setTexture("uFarTex", textures.far);
    this.backdropMat.setTexture("uSilkTex", textures.silk);
    this.backdropMat.setFloat("uViewHalfH", this.viewHalfH);
    this.backdropMat.setFloat("uTime", 0);
    this.backdropMat.setVector4("uScroll", this.uScroll);
    this.backdropMat.setVector4("uMood", this.uMood);
    this.backdropMat.setVector4("uFlash", this.uFlash);
    this.backdropMat.setVector4("uWeaverGlow", this.uWeaverGlow);
    this.backdropMat.setVector4("uHeroGlow", this.uHeroGlow);
    this.bindPalette(this.backdropMat);
    this.backdropMat.setColor3("uRay", this.cRay);
    this.backdropMat.setColor3("uGlow", this.cGlow);
    this.backdropMat.setColor3("uSilk", this.cSilk);
    this.backdropMat.setColor3("uMoteFar", this.cMoteFar);
    this.backdropMat.setColor3("uWeaverGlowColor", this.cWeaverGlow);
    this.backdrop.material = this.backdropMat;

    // ---- side walls ----
    this.wallMat = this.createWallMaterial("arenaWallMat", 0);
    this.trimMat = this.createWallMaterial("arenaWallTrimMat", 1);

    const wallDepth = WALL_BACK_Z - WALL_FRONT_Z;
    const wallCenterZ = (WALL_BACK_Z + WALL_FRONT_Z) * 0.5;
    this.walls = [-1, 1].map((sideSign) => {
      const wall = BABYLON.MeshBuilder.CreateBox(
        sideSign < 0 ? "leftWall" : "rightWall",
        { width: WALL_THICKNESS, height: 140, depth: wallDepth },
        scene
      );
      wall.position.set(sideSign * (WALL_INNER_X + WALL_THICKNESS * 0.5), this.camY, wallCenterZ);
      wall.material = this.wallMat;
      wall.isPickable = false;
      wall.alwaysSelectAsActiveMesh = true;
      return wall;
    });

    // ---- ledges (merged per wall, scrolled by modulo so one draw call each) ----
    this.ribs = [-1, 1].map((sideSign) => {
      const parts: BABYLON.Mesh[] = [];
      // Heights vary per rib with a 10-rib pattern; the mesh wraps by the full
      // pattern period, so it covers one period plus the visible span.
      for (let k = -3; k <= 16; k++) {
        const idx = ((k % RIB_PATTERN) + RIB_PATTERN) % RIB_PATTERN;
        const h = 0.2 + Math.abs(Math.sin(idx * 1.9)) * 0.26;
        const protrude = 0.22 + Math.abs(Math.cos(idx * 2.3)) * 0.12;
        const rib = BABYLON.MeshBuilder.CreateBox(
          "arenaRibPart",
          { width: protrude * 2, height: h, depth: wallDepth - 0.1 },
          scene
        );
        rib.position.set(sideSign * WALL_INNER_X, k * RIB_SPACING + (idx % 3) * 0.9, wallCenterZ + 0.05);
        parts.push(rib);
      }
      const merged = BABYLON.Mesh.MergeMeshes(parts, true, true);
      const ribs = merged ?? BABYLON.MeshBuilder.CreateBox("arenaRibFallback", { size: 0.01 }, scene);
      ribs.name = sideSign < 0 ? "arenaLeftLedges" : "arenaRightLedges";
      ribs.material = this.trimMat;
      ribs.isPickable = false;
      ribs.alwaysSelectAsActiveMesh = true;
      return ribs;
    });

    // ---- teal wall inlays (wall decor / speed reference) ----
    // Short, thin and recessed behind the play plane, in a dim teal that sits
    // well below gameplay brightness (never bloom, never reads as UI).
    this.tickMat = new BABYLON.StandardMaterial("arenaTickMat", scene);
    this.tickMat.disableLighting = true;
    this.tickMat.diffuseColor = new BABYLON.Color3(0, 0, 0);
    this.tickMat.specularColor = new BABYLON.Color3(0, 0, 0);
    this.tickMat.emissiveColor = CALM.tick.clone();
    this.ticks = [-1, 1].map((sideSign) => {
      const parts: BABYLON.Mesh[] = [];
      for (let k = -12; k <= 24; k++) {
        const tick = BABYLON.MeshBuilder.CreateBox(
          "arenaTickPart",
          { width: 0.08, height: 0.05, depth: 1.4 },
          scene
        );
        tick.position.set(sideSign * 14.97, k * TICK_PERIOD, 1.1);
        parts.push(tick);
      }
      const merged = BABYLON.Mesh.MergeMeshes(parts, true, true);
      const ticks = merged ?? BABYLON.MeshBuilder.CreateBox("arenaTickFallback", { size: 0.01 }, scene);
      ticks.name = sideSign < 0 ? "arenaLeftTicks" : "arenaRightTicks";
      ticks.material = this.tickMat;
      ticks.isPickable = false;
      ticks.alwaysSelectAsActiveMesh = true;
      return ticks;
    });

    registry.set(scene, this);
  }

  private bindPalette(mat: BABYLON.ShaderMaterial): void {
    mat.setColor3("uDeep", this.cDeep);
    mat.setColor3("uHaze", this.cHaze);
    mat.setColor3("uRim", this.cRim);
    mat.setColor3("uEmber", this.cEmber);
    mat.setColor3("uFlashColor", this.cFlash);
  }

  private createWallMaterial(name: string, trim: number): BABYLON.ShaderMaterial {
    const mat = new BABYLON.ShaderMaterial(
      name,
      this.scene,
      { vertexSource: WALL_VERTEX, fragmentSource: WALL_FRAGMENT },
      {
        attributes: ["position", "normal"],
        uniforms: [
          "world",
          "viewProjection",
          "uCamY",
          "uViewHalfH0",
          "uWallScroll",
          "uTrim",
          "uDeep",
          "uHaze",
          "uRim",
          "uEmber",
          "uMood",
          "uFlashWorld",
          "uFlashColor"
        ],
        samplers: ["uWallTex"]
      }
    );
    mat.setTexture("uWallTex", this.textures.wall);
    mat.setFloat("uCamY", this.camY);
    mat.setFloat("uViewHalfH0", 28.5);
    mat.setFloat("uWallScroll", 0);
    mat.setFloat("uTrim", trim);
    mat.setVector4("uMood", this.uMood);
    mat.setVector4("uFlashWorld", this.uFlashWorld);
    this.bindPalette(mat);
    return mat;
  }

  /**
   * Per render frame: world scroll offset (interpolated), camera Y, aspect.
   * Every layer scrolls by the same world distance; perspective makes deeper
   * layers move slower on screen, so parallax is physically consistent.
   */
  public sync(scrollOffset: number, cameraY: number, cameraZ: number, aspect: number, tanHalfFov: number): void {
    this.camY = cameraY;
    this.planeDist = Math.max(1, PLANE_Z - cameraZ);
    const safeAspect = aspect > 0.05 ? aspect : 0.5625;
    this.viewHalfH = (this.planeDist * tanHalfFov) / safeAspect;
    const viewHalfH0 = (Math.max(1, -cameraZ) * tanHalfFov) / safeAspect;

    this.backdrop.position.y = cameraY;
    for (let i = 0; i < this.walls.length; i++) this.walls[i].position.y = cameraY;

    const ribPhase = scrollOffset % RIB_PERIOD;
    const tickPhase = scrollOffset % TICK_PERIOD;
    for (let i = 0; i < this.ribs.length; i++) this.ribs[i].position.y = cameraY - 14.0 - ribPhase;
    for (let i = 0; i < this.ticks.length; i++) this.ticks[i].position.y = cameraY - 14.0 - tickPhase;

    // Layer V offsets. The plane sits at the near layer's depth; mid/far are
    // virtual depths (26, 70) whose textures were painted at plane scale, so
    // their world tile is scaled by the depth ratio.
    const near = this.planeDist;
    const midRatio = (26.0 - cameraZ) / near;
    const farRatio = (70.0 - cameraZ) / near;
    this.uScroll.x = fract(scrollOffset / ARENA_LAYER_TILE.NEAR);
    this.uScroll.y = fract(scrollOffset / (ARENA_LAYER_TILE.MID * midRatio));
    this.uScroll.z = fract(scrollOffset / (ARENA_LAYER_TILE.FAR * farRatio));
    this.uScroll.w = scrollOffset % SCROLL_WRAP;

    this.backdropMat.setFloat("uViewHalfH", this.viewHalfH);
    const wallScroll = fract(scrollOffset / ARENA_LAYER_TILE.WALL);
    this.wallMat.setFloat("uCamY", cameraY);
    this.wallMat.setFloat("uViewHalfH0", viewHalfH0);
    this.wallMat.setFloat("uWallScroll", wallScroll);
    this.trimMat.setFloat("uCamY", cameraY);
    this.trimMat.setFloat("uViewHalfH0", viewHalfH0);
  }

  /** Mood inputs, all 0..1 (danger/lowHp already include their pulse). */
  public setMood(time: number, danger: number, lowHp: number, playerDeath: number, rayStrength: number): void {
    this.backdropMat.setFloat("uTime", time % 1000);
    this.uMood.set(danger, lowHp, playerDeath, rayStrength);
    const d = Math.min(1, Math.max(0, danger));
    BABYLON.Color3.LerpToRef(CALM.deep, DANGER.deep, d, this.cDeep);
    BABYLON.Color3.LerpToRef(CALM.haze, DANGER.haze, d, this.cHaze);
    BABYLON.Color3.LerpToRef(CALM.rim, DANGER.rim, d, this.cRim);
    BABYLON.Color3.LerpToRef(CALM.ray, DANGER.ray, d, this.cRay);
    BABYLON.Color3.LerpToRef(CALM.glow, DANGER.glow, d, this.cGlow);
    BABYLON.Color3.LerpToRef(CALM.ember, DANGER.ember, d, this.cEmber);
    BABYLON.Color3.LerpToRef(CALM.silk, DANGER.silk, d, this.cSilk);
    BABYLON.Color3.LerpToRef(CALM.moteFar, DANGER.moteFar, d, this.cMoteFar);
    BABYLON.Color3.LerpToRef(CALM.tick, DANGER.tick, d, this.tickMat.emissiveColor);
    const dim = 1.0 - Math.min(1, Math.max(0, playerDeath)) * 0.45;
    this.tickMat.emissiveColor.scaleToRef(dim, this.tickMat.emissiveColor);
  }

  /** Light bloom flash on the backdrop at a world position (death flash / impacts). */
  public setFlash(worldX: number, worldY: number, intensity: number, ringRadius: number, r: number, g: number, b: number): void {
    const s = this.planeDist / Math.max(1, this.planeDist - PLANE_Z);
    this.uFlash.set(worldX * s, (worldY - this.camY) * s, intensity, ringRadius * s);
    this.uFlashWorld.set(worldX, worldY, intensity, ringRadius);
    this.cFlash.set(r, g, b);
  }

  /** Coloured light spill from the Weaver onto the shaft behind it. */
  public setWeaverGlow(worldX: number, worldY: number, intensity: number, radius: number, r: number, g: number, b: number): void {
    const s = this.planeDist / Math.max(1, this.planeDist - PLANE_Z);
    this.uWeaverGlow.set(worldX * s, (worldY - this.camY) * s, intensity, radius * s);
    this.cWeaverGlow.set(r, g, b);
  }

  /** Faint cool halo behind the hero larva so it always separates from the shaft. */
  public setHeroGlow(worldX: number, worldY: number, intensity: number): void {
    const s = this.planeDist / Math.max(1, this.planeDist - PLANE_Z);
    this.uHeroGlow.x = worldX * s;
    this.uHeroGlow.y = (worldY - this.camY) * s;
    this.uHeroGlow.z = intensity;
  }

  public dispose(): void {
    registry.delete(this.scene);
    this.backdrop.dispose();
    this.walls.forEach((m) => m.dispose());
    this.ribs.forEach((m) => m.dispose());
    this.ticks.forEach((m) => m.dispose());
    this.backdropMat.dispose();
    this.wallMat.dispose();
    this.trimMat.dispose();
    this.tickMat.dispose();
    this.textures.near.dispose();
    this.textures.mid.dispose();
    this.textures.far.dispose();
    this.textures.wall.dispose();
    this.textures.silk.dispose();
  }
}

function fract(v: number): number {
  return v - Math.floor(v);
}
