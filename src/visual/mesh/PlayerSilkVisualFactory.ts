import { applyProceduralTextures, removeMeshFromShadows } from "../../core/utils/EngineUtils";
import * as BABYLON from "@babylonjs/core";
import { ProceduralTextureGenerator } from "../scene/ProceduralTextureGenerator";
import { CharacterRimMaterialPlugin } from "./CharacterRimMaterialPlugin";
import {
  createCharacterGlowMaterial,
  createCharacterRng,
  getCharacterSoftGlowTexture
} from "./CharacterGlowTextures";

/**
 * Hero silhouette tuning (visual only: the gameplay capsule/hurtbox keeps
 * ARENA_CONFIG.ENTITY.PLAYER_RADIUS / PLAYER_HEIGHT).
 */
export const PLAYER_LARVA_VISUAL = {
  /**
   * Visual enlargement over the gameplay capsule so the hero reads at 720x1280 and 1280x800
   * (the hurtbox is unchanged).
   */
  SCALE: 1.4,
  BODY_ALBEDO: new BABYLON.Color3(0.94, 0.91, 0.84),
  HEAD_ALBEDO: new BABYLON.Color3(0.97, 0.94, 0.88),
  /** Self-illumination floor so the pearl body never sinks into the dark shaft. */
  BASE_EMISSIVE: new BABYLON.Color3(0.3, 0.29, 0.27),
  RIM_COLOR: new BABYLON.Color3(0.62, 0.95, 1.0),
  /** Tighter, hotter rim: a crisp cyan-white edge line just inside the dark outline. */
  RIM_INTENSITY: 1.7,
  RIM_POWER: 2.6,
  HALO_COLOR: new BABYLON.Color3(0.5, 0.84, 1.0),
  /** Faint cyan presence beyond the dark backing (never a bright disc over the hero). */
  HALO_ALPHA: 0.14,
  /**
   * Inverted-hull ink outline (local units, pushed along the normals): a crisp near-black
   * silhouette line so the pearl body reads against white bursts, the reticle and bloom.
   */
  OUTLINE_WIDTH: 0.11,
  OUTLINE_COLOR: new BABYLON.Color3(0.016, 0.006, 0.04),
  /**
   * Flash outline: a second, wider ink hull switched on through white flashes (fling impact,
   * damage, the Weaver's death burst) so the hero stays the highest-contrast shape on screen.
   */
  OUTLINE_FLASH_WIDTH: 0.2,
  OUTLINE_FLASH_COLOR: new BABYLON.Color3(0.0, 0.0, 0.006),
  /**
   * The larva renders in its own rendering group (depth cleared before it), so impact
   * bursts, sparks and overlays drawn in group 0 can never swallow the hero.
   */
  RENDER_GROUP: 2,
  /** Rim multipliers while flung (LAUNCHING) and in the instant after a hit lands. */
  LAUNCH_RIM_BOOST: 0.45,
  IMPACT_RIM_BOOST: 1.0,
  /** Hot cyan-white impact glow (rim tint, halo flare). */
  IMPACT_GLOW_COLOR: new BABYLON.Color3(0.78, 0.98, 1.0),
  /** Dark soft backing behind the larva (always on, deeper while flung, near-opaque at
   * impact and on a hit): keeps the pearl body readable against white bursts and bloom. */
  BACKING_ALPHA_BASE: 0.34,
  BACKING_ALPHA_LAUNCH: 0.58,
  BACKING_ALPHA_IMPACT: 0.92,
  /** Damage flash: a white flash vanishes on a pearl body, so the hero flashes hot red-pink. */
  HIT_FLASH_COLOR: new BABYLON.Color3(1.0, 0.26, 0.3),
  COCOON_STRAND_COLOR: new BABYLON.Color3(0.93, 0.88, 1.0),
  COCOON_SHELL_COLOR: new BABYLON.Color3(0.82, 0.74, 1.0),
  COCOON_LAYERS: 3
} as const;

/** Handles the dressing system needs to drive the hero's states each frame. */
export interface PlayerLarvaRig {
  bodyMaterial: BABYLON.PBRMaterial;
  headMaterial: BABYLON.PBRMaterial;
  rimPlugins: CharacterRimMaterialPlugin[];
  silkMaterial: BABYLON.StandardMaterial;
  halo: BABYLON.Mesh;
  haloMaterial: BABYLON.StandardMaterial;
  backing: BABYLON.Mesh;
  backingMaterial: BABYLON.StandardMaterial;
  outlineMaterial: BABYLON.StandardMaterial;
  /** Wider ink hulls, disabled until a flash envelope turns them on. */
  flashOutlines: BABYLON.Mesh[];
  cocoonRoot: BABYLON.TransformNode;
  cocoonLayers: BABYLON.Mesh[];
  cocoonStrandMaterial: BABYLON.StandardMaterial;
  cocoonShell: BABYLON.Mesh;
  cocoonShellMaterial: BABYLON.StandardMaterial;
}

/**
 * Larva-local Y of the head centre (where the tether strand enters the larva), derived from
 * the same proportions decoratePlayerSilkVisual builds with.
 */
export function getLarvaHeadCenterY(height: number, radius: number): number {
  const S = PLAYER_LARVA_VISUAL.SCALE;
  const headR = radius * S * 0.84;
  return (height * S) / 2 - headR * 0.92;
}

export function getPlayerLarvaRig(node: BABYLON.Node | null | undefined): PlayerLarvaRig | null {
  const meta = node?.metadata as { larvaRig?: PlayerLarvaRig } | null | undefined;
  return meta?.larvaRig ?? null;
}

export async function createPlayerVisualMesh(
  scene: BABYLON.Scene,
  height: number,
  radius: number,
  subdivisions: number
): Promise<BABYLON.Mesh> {
  const pMesh = BABYLON.MeshBuilder.CreateCapsule(
    "playerVisual",
    {
      height,
      radius,
      subdivisions
    },
    scene
  );

  const pMat = new BABYLON.PBRMaterial("playerMat", scene);
  pMat.albedoColor = PLAYER_LARVA_VISUAL.BODY_ALBEDO.clone();
  pMat.metallic = 0.0;
  pMat.roughness = 0.5;
  pMesh.material = pMat;

  await decoratePlayerSilkVisual(scene, pMesh, height, radius);
  // No Babylon TrailMesh: it only records on drawn frames, so the juice track draws a
  // sim-time trail instead.

  return pMesh;
}

/**
 * Builds one silk strand that spirals over a surface of revolution. Points stay on
 * the surface (no rigid tilt), so wraps hug the body instead of floating off it.
 */
function surfaceWrap(
  rng: () => number,
  name: string,
  scene: BABYLON.Scene,
  radiusAt: (y: number) => number,
  depthScale: number,
  yStart: number,
  yEnd: number,
  turns: number,
  tiltAmp: number,
  tubeRadius: number,
  lift: number
): BABYLON.Mesh {
  const points: BABYLON.Vector3[] = [];
  const steps = 40;
  const phase = rng() * Math.PI * 2;
  const tiltPhase = rng() * Math.PI * 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const theta = phase + t * turns * Math.PI * 2;
    const y = yStart + (yEnd - yStart) * t + Math.sin(theta + tiltPhase) * tiltAmp;
    const r = radiusAt(y) * lift * (1.0 + Math.sin(t * 19.0 + phase) * 0.035);
    points.push(new BABYLON.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r * depthScale));
  }
  return BABYLON.MeshBuilder.CreateTube(
    name,
    { path: points, radius: tubeRadius, tessellation: 5, cap: BABYLON.Mesh.NO_CAP },
    scene
  );
}

/**
 * Inverted-hull outline: a copy of `source` pushed out along its normals, drawn with front
 * faces culled so only the rim beyond the silhouette shows. Zero shader work, one draw call.
 */
function buildOutlineHull(
  source: BABYLON.Mesh,
  name: string,
  width: number,
  material: BABYLON.Material,
  scene: BABYLON.Scene
): BABYLON.Mesh | null {
  const positions = source.getVerticesData(BABYLON.VertexBuffer.PositionKind);
  const normals = source.getVerticesData(BABYLON.VertexBuffer.NormalKind);
  const indices = source.getIndices();
  if (!positions || !normals || !indices) return null;
  const pushed = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i++) pushed[i] = positions[i] + normals[i] * width;
  const hull = new BABYLON.Mesh(name, scene);
  const vd = new BABYLON.VertexData();
  vd.positions = pushed;
  vd.normals = Float32Array.from(normals);
  vd.indices = Uint32Array.from(indices);
  vd.applyToMesh(hull, false);
  hull.position.copyFrom(source.position);
  hull.rotation.copyFrom(source.rotation);
  hull.scaling.copyFrom(source.scaling);
  hull.material = material;
  hull.isPickable = false;
  hull.receiveShadows = false;
  return hull;
}

function mergeOrFirst(meshes: BABYLON.Mesh[], name: string): BABYLON.Mesh {
  const merged = BABYLON.Mesh.MergeMeshes(meshes, true, true);
  if (merged) {
    merged.name = name;
    return merged;
  }
  return meshes[0];
}

export async function decoratePlayerSilkVisual(
  scene: BABYLON.Scene,
  pMesh: BABYLON.Mesh,
  height: number,
  radius: number
): Promise<void> {
  pMesh.isVisible = false;

  const childMeshes = pMesh.getChildMeshes();
  for (let i = 0; i < childMeshes.length; i++) {
    childMeshes[i].dispose();
  }

  removeMeshFromShadows(pMesh, scene);

  const rng = createCharacterRng(0x51c4);
  const S = PLAYER_LARVA_VISUAL.SCALE;
  const R = radius * S;
  const H = height * S;

  // ── Materials ────────────────────────────────────────────────────────────
  const textureGen = new ProceduralTextureGenerator();

  const bodyMat = new BABYLON.PBRMaterial("playerSilkMat", scene);
  bodyMat.albedoColor = PLAYER_LARVA_VISUAL.BODY_ALBEDO.clone();
  bodyMat.metallic = 0.04;
  bodyMat.roughness = 0.48;

  await applyProceduralTextures(textureGen, "silkFiber", scene, bodyMat, {
    resolution: 256,
    noiseScale: 34.0,
    bumpStrength: 1.1,
    baseColor: new BABYLON.Color3(1.0, 1.0, 1.0),
    roughnessMin: 0.35,
    roughnessMax: 0.6,
    metallic: 0.05
  });

  bodyMat.metallic = 0.04;
  bodyMat.roughness = 0.5;
  bodyMat.sheen.isEnabled = true;
  bodyMat.sheen.intensity = 0.55;
  bodyMat.sheen.roughness = 0.35;
  bodyMat.sheen.color = new BABYLON.Color3(0.82, 0.94, 1.0);
  bodyMat.iridescence.isEnabled = true;
  bodyMat.iridescence.intensity = 0.45;
  bodyMat.iridescence.indexOfRefraction = 1.3;
  bodyMat.iridescence.minimumThickness = 180;
  bodyMat.iridescence.maximumThickness = 420;
  bodyMat.emissiveColor = PLAYER_LARVA_VISUAL.BASE_EMISSIVE.clone();
  bodyMat.enableSpecularAntiAliasing = true;
  bodyMat.forceIrradianceInFragment = true;

  const headMat = new BABYLON.PBRMaterial("playerHeadMat", scene);
  headMat.albedoColor = PLAYER_LARVA_VISUAL.HEAD_ALBEDO.clone();
  headMat.metallic = 0.0;
  headMat.roughness = 0.38;
  headMat.sheen.isEnabled = true;
  headMat.sheen.intensity = 0.5;
  headMat.sheen.color = new BABYLON.Color3(0.85, 0.95, 1.0);
  headMat.clearCoat.isEnabled = true;
  headMat.clearCoat.intensity = 0.6;
  headMat.clearCoat.roughness = 0.12;
  headMat.emissiveColor = PLAYER_LARVA_VISUAL.BASE_EMISSIVE.clone();
  headMat.enableSpecularAntiAliasing = true;

  const rimOptions = {
    rimColor: PLAYER_LARVA_VISUAL.RIM_COLOR,
    rimIntensity: PLAYER_LARVA_VISUAL.RIM_INTENSITY,
    rimPower: PLAYER_LARVA_VISUAL.RIM_POWER,
    flashBodyTint: 0.55,
    flashRimBoost: 2.6
  };
  const bodyRim = new CharacterRimMaterialPlugin(bodyMat, rimOptions);
  const headRim = new CharacterRimMaterialPlugin(headMat, rimOptions);
  bodyRim.flashColor.copyFrom(PLAYER_LARVA_VISUAL.HIT_FLASH_COLOR);
  headRim.flashColor.copyFrom(PLAYER_LARVA_VISUAL.HIT_FLASH_COLOR);

  const eyeMat = new BABYLON.PBRMaterial("playerEyeMat", scene);
  eyeMat.albedoColor = new BABYLON.Color3(0.01, 0.01, 0.02);
  eyeMat.metallic = 0.0;
  eyeMat.roughness = 0.1;
  eyeMat.clearCoat.isEnabled = true;
  eyeMat.clearCoat.intensity = 1.0;
  eyeMat.clearCoat.roughness = 0.02;

  const silkMat = new BABYLON.StandardMaterial("playerSilkWrapMat", scene);
  silkMat.disableLighting = true;
  silkMat.diffuseColor.set(0, 0, 0);
  silkMat.specularColor.set(0, 0, 0);
  silkMat.emissiveColor = new BABYLON.Color3(0.92, 0.97, 1.0);

  // ── Segmented larva body (head up: silk leaves from the spinneret) ────────
  const headR = R * 0.84;
  const headY = H / 2 - headR * 0.92;
  const bodyTop = headY - headR * 0.9;
  const bodyBottom = -H / 2 + R * 0.32;
  const profile = [0.94, 1.0, 0.98, 0.9, 0.76, 0.58, 0.4];
  const segCount = profile.length;
  const spacing = (bodyTop - bodyBottom) / (segCount - 1);

  const segments: BABYLON.Mesh[] = [];
  for (let i = 0; i < segCount; i++) {
    const r = R * profile[i];
    const seg = BABYLON.MeshBuilder.CreateSphere(
      `player_larva_seg_${i}`,
      {
        diameterX: r * 2.0,
        diameterY: Math.max(spacing * 1.6, r * 0.9),
        diameterZ: r * 1.84,
        segments: 14
      },
      scene
    );
    seg.position.set(0, bodyTop - spacing * i, 0);
    segments.push(seg);
  }
  const body = mergeOrFirst(segments, "player_larva_body");
  body.material = bodyMat;
  body.parent = pMesh;

  const head = BABYLON.MeshBuilder.CreateSphere(
    "player_larva_head",
    { diameterX: headR * 2.0, diameterY: headR * 1.86, diameterZ: headR * 1.9, segments: 18 },
    scene
  );
  head.position.set(0, headY, 0);
  head.material = headMat;
  head.parent = pMesh;

  // ── Ink outline (inverted hulls of body + head) ───────────────────────────
  const outlineMat = new BABYLON.StandardMaterial("playerOutlineMat", scene);
  outlineMat.disableLighting = true;
  outlineMat.diffuseColor.set(0, 0, 0);
  outlineMat.specularColor.set(0, 0, 0);
  outlineMat.emissiveColor = PLAYER_LARVA_VISUAL.OUTLINE_COLOR.clone();
  outlineMat.backFaceCulling = true;
  outlineMat.cullBackFaces = false;
  outlineMat.fogEnabled = false;
  const outlineW = PLAYER_LARVA_VISUAL.OUTLINE_WIDTH;
  const bodyHull = buildOutlineHull(body, "player_larva_outline_body", outlineW, outlineMat, scene);
  if (bodyHull) bodyHull.parent = pMesh;
  const headHull = buildOutlineHull(head, "player_larva_outline_head", outlineW, outlineMat, scene);
  if (headHull) headHull.parent = pMesh;

  const flashOutlineMat = outlineMat.clone("playerFlashOutlineMat");
  flashOutlineMat.emissiveColor = PLAYER_LARVA_VISUAL.OUTLINE_FLASH_COLOR.clone();
  const flashW = PLAYER_LARVA_VISUAL.OUTLINE_FLASH_WIDTH;
  const flashOutlines: BABYLON.Mesh[] = [];
  const flashBody = buildOutlineHull(body, "player_larva_flash_outline_body", flashW, flashOutlineMat, scene);
  const flashHead = buildOutlineHull(head, "player_larva_flash_outline_head", flashW, flashOutlineMat, scene);
  if (flashBody) flashOutlines.push(flashBody);
  if (flashHead) flashOutlines.push(flashHead);
  for (let i = 0; i < flashOutlines.length; i++) {
    flashOutlines[i].parent = pMesh;
    flashOutlines[i].setEnabled(false);
  }

  // Big dark Knight-style eyes facing the camera (-Z).
  for (let side = -1; side <= 1; side += 2) {
    const eye = BABYLON.MeshBuilder.CreateSphere(
      `player_larva_eye_${side < 0 ? "l" : "r"}`,
      { diameterX: headR * 0.46, diameterY: headR * 0.66, diameterZ: headR * 0.3, segments: 10 },
      scene
    );
    eye.position.set(side * headR * 0.4, headY - headR * 0.06, -headR * 0.84);
    eye.rotation.z = side * 0.12;
    eye.material = eyeMat;
    eye.parent = pMesh;
  }

  // Spinneret bead where the tether strand leaves the head.
  const spinneret = BABYLON.MeshBuilder.CreateSphere(
    "player_larva_spinneret",
    { diameter: headR * 0.34, segments: 8 },
    scene
  );
  spinneret.position.set(0, headY + headR * 0.88, 0);
  spinneret.material = silkMat;
  spinneret.parent = pMesh;

  // Segment seams + a few loose silk wraps for "spun silk" detail.
  const silkPieces: BABYLON.Mesh[] = [];
  for (let i = 0; i < segCount - 1; i++) {
    const jointR = R * Math.min(profile[i], profile[i + 1]) * 0.98;
    const seam = BABYLON.MeshBuilder.CreateTorus(
      `player_larva_seam_${i}`,
      { diameter: jointR * 2.0, thickness: R * 0.07, tessellation: 18 },
      scene
    );
    seam.position.set(0, bodyTop - spacing * (i + 0.5), 0);
    seam.scaling.z = 0.92;
    seam.rotation.x = 0.08 * Math.sin(i * 1.7);
    silkPieces.push(seam);
  }
  const larvaRadiusAt = (y: number): number => {
    const f = (bodyTop - y) / spacing;
    if (f <= 0) return R * profile[0];
    if (f >= segCount - 1) return R * profile[segCount - 1];
    const i0 = Math.floor(f);
    const k = f - i0;
    return R * (profile[i0] * (1 - k) + profile[i0 + 1] * k);
  };
  for (let w = 0; w < 3; w++) {
    silkPieces.push(
      surfaceWrap(
        rng,
        `player_larva_wrap_${w}`,
        scene,
        larvaRadiusAt,
        0.92,
        bodyTop - spacing * (0.4 + w * 1.6),
        bodyTop - spacing * (1.3 + w * 1.6),
        w % 2 === 0 ? 1.15 : -1.15,
        spacing * 0.35,
        R * 0.034,
        1.02
      )
    );
  }
  const silk = mergeOrFirst(silkPieces, "player_larva_silk");
  silk.material = silkMat;
  silk.parent = pMesh;

  // ── Soft cyan-white presence halo (behind the larva, additive) ────────────
  const haloMat = createCharacterGlowMaterial(
    "playerHaloMat",
    scene,
    getCharacterSoftGlowTexture(scene),
    PLAYER_LARVA_VISUAL.HALO_COLOR,
    PLAYER_LARVA_VISUAL.HALO_ALPHA
  );
  const halo = BABYLON.MeshBuilder.CreatePlane(
    "player_larva_halo",
    { width: R * 6.2, height: H * 1.75 },
    scene
  );
  // At the body's mid-plane: the larva's front occludes it, so it only glows around the silhouette.
  halo.position.set(0, 0, R * 0.2);
  halo.material = haloMat;
  halo.isPickable = false;
  halo.alphaIndex = 0;
  halo.parent = pMesh;

  // ── Dark soft backing (normal alpha blend, drawn AFTER the additive halo so the
  // glow survives only beyond it: dark near the silhouette, faint cyan further out) ──
  const backingMat = new BABYLON.StandardMaterial("playerBackingMat", scene);
  backingMat.disableLighting = true;
  backingMat.diffuseColor.set(0, 0, 0);
  backingMat.specularColor.set(0, 0, 0);
  backingMat.emissiveColor.set(0.01, 0.0, 0.03);
  backingMat.opacityTexture = getCharacterSoftGlowTexture(scene);
  backingMat.alpha = PLAYER_LARVA_VISUAL.BACKING_ALPHA_BASE;
  backingMat.alphaMode = BABYLON.Engine.ALPHA_COMBINE;
  backingMat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
  backingMat.backFaceCulling = false;
  backingMat.disableDepthWrite = true;
  backingMat.fogEnabled = false;
  const backing = BABYLON.MeshBuilder.CreatePlane(
    "player_larva_backing",
    { width: R * 4.2, height: H * 1.4 },
    scene
  );
  backing.position.set(0, 0, R * 0.45);
  backing.material = backingMat;
  backing.isPickable = false;
  backing.alphaIndex = 1;
  backing.parent = pMesh;

  // ── Web-trap cocoon (hidden until TraversalState.isWebTrapped) ────────────
  const cocoonRoot = new BABYLON.TransformNode("player_web_cocoon", scene);
  cocoonRoot.parent = pMesh;

  const strandMat = new BABYLON.StandardMaterial("playerCocoonStrandMat", scene);
  strandMat.disableLighting = true;
  strandMat.diffuseColor.set(0, 0, 0);
  strandMat.specularColor.set(0, 0, 0);
  strandMat.emissiveColor = PLAYER_LARVA_VISUAL.COCOON_STRAND_COLOR.clone();
  strandMat.alpha = 0.95;
  strandMat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;

  const shellMat = new BABYLON.StandardMaterial("playerCocoonShellMat", scene);
  shellMat.disableLighting = true;
  shellMat.diffuseColor.set(0, 0, 0);
  shellMat.specularColor.set(0, 0, 0);
  shellMat.emissiveColor = PLAYER_LARVA_VISUAL.COCOON_SHELL_COLOR.clone();
  shellMat.alpha = 0.55;
  shellMat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
  shellMat.opacityFresnelParameters = new BABYLON.FresnelParameters({
    bias: 0.12,
    power: 1.6,
    leftColor: new BABYLON.Color3(1, 1, 1),
    rightColor: new BABYLON.Color3(0.18, 0.18, 0.18)
  });
  shellMat.emissiveFresnelParameters = new BABYLON.FresnelParameters({
    bias: 0.2,
    power: 1.4,
    leftColor: new BABYLON.Color3(1.0, 0.98, 1.0),
    rightColor: new BABYLON.Color3(0.55, 0.48, 0.8)
  });
  shellMat.backFaceCulling = true;

  const cocoonAx = R * 1.32;
  const cocoonAy = H * 0.58;
  const cocoonAz = R * 1.22;
  const cocoonShell = BABYLON.MeshBuilder.CreateSphere(
    "player_web_cocoon_shell",
    { diameterX: cocoonAx * 2, diameterY: cocoonAy * 2, diameterZ: cocoonAz * 2, segments: 16 },
    scene
  );
  cocoonShell.material = shellMat;
  cocoonShell.isPickable = false;
  cocoonShell.parent = cocoonRoot;

  const cocoonLayers: BABYLON.Mesh[] = [];
  for (let layer = 0; layer < PLAYER_LARVA_VISUAL.COCOON_LAYERS; layer++) {
    const strands: BABYLON.Mesh[] = [];
    const strandCount = 4 + layer;
    const grow = 1.0 + layer * 0.07;
    for (let s = 0; s < strandCount; s++) {
      const span = 0.86 - rng() * 0.22;
      const dir = rng() < 0.5 ? -1 : 1;
      strands.push(
        surfaceWrap(
          rng,
          `player_web_strand_${layer}_${s}`,
          scene,
          (y: number) => {
            const ny = Math.max(-0.985, Math.min(0.985, y / (cocoonAy * grow)));
            return cocoonAx * grow * Math.sqrt(1 - ny * ny);
          },
          cocoonAz / cocoonAx,
          cocoonAy * grow * span,
          -cocoonAy * grow * span,
          dir * (1.3 + rng() * 1.5),
          cocoonAy * grow * (0.15 + rng() * 0.3),
          R * (0.05 - layer * 0.008),
          1.03
        )
      );
    }
    const layerMesh = mergeOrFirst(strands, `player_web_cocoon_layer_${layer}`);
    layerMesh.material = strandMat;
    layerMesh.isPickable = false;
    layerMesh.parent = cocoonRoot;
    cocoonLayers.push(layerMesh);
  }
  cocoonRoot.setEnabled(false);

  const rig: PlayerLarvaRig = {
    bodyMaterial: bodyMat,
    headMaterial: headMat,
    rimPlugins: [bodyRim, headRim],
    silkMaterial: silkMat,
    halo,
    haloMaterial: haloMat,
    backing,
    backingMaterial: backingMat,
    outlineMaterial: outlineMat,
    flashOutlines,
    cocoonRoot,
    cocoonLayers,
    cocoonStrandMaterial: strandMat,
    cocoonShell,
    cocoonShellMaterial: shellMat
  };
  if (!pMesh.metadata) pMesh.metadata = {};
  pMesh.metadata.larvaRig = rig;

  body.receiveShadows = true;
  head.receiveShadows = true;

  // Hero draws above every particle/burst layer (see RENDER_GROUP).
  pMesh.renderingGroupId = PLAYER_LARVA_VISUAL.RENDER_GROUP;
  const larvaMeshes = pMesh.getChildMeshes(false);
  for (let i = 0; i < larvaMeshes.length; i++) {
    larvaMeshes[i].renderingGroupId = PLAYER_LARVA_VISUAL.RENDER_GROUP;
  }
}
