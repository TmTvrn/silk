import { applyProceduralTextures, removeMeshFromShadows } from "../../core/utils/EngineUtils";
import { ARENA_CONFIG, VISUAL_JUICE_CONFIG } from "../../core/engine/ArenaConfig";
import * as BABYLON from "@babylonjs/core";
import { SilkMaterialPlugin } from "../lighting/SilkMaterialPlugin";
import { ProceduralTextureGenerator } from "../scene/ProceduralTextureGenerator";
import { CharacterRimMaterialPlugin } from "./CharacterRimMaterialPlugin";
import {
  createCharacterGlowMaterial,
  createCharacterRng,
  getCharacterHaloRingTexture,
  getCharacterSoftGlowTexture
} from "./CharacterGlowTextures";

/** Weaver silhouette + state dressing tuning (visual only). */
export const WEAVER_VISUAL_DRESSING = {
  /** Cool moonlight rim so the dark chitin separates from the violet/teal backdrop. */
  RIM_COLOR: new BABYLON.Color3(0.6, 0.66, 1.0),
  RIM_POWER: 2.6,
  RIM_CARAPACE: 0.85,
  RIM_LEGS: 1.0,
  RIM_FEET: 0.85,
  /** Painted key light: tight gloss highlights sculpt the chitin (not flat-lit). */
  KEY_COLOR: new BABYLON.Color3(0.82, 0.86, 1.0),
  KEY_CARAPACE: 0.5,
  KEY_LEGS: 0.32,
  /** Berserk accent (#ff3b1f). */
  BERSERK_COLOR: new BABYLON.Color3(1.0, 0.231, 0.122),
  /** Calm-phase eye glow: cold pale violet, so lime (telegraph) and red-orange (berserk) read as changes. */
  EYE_CALM: new BABYLON.Color3(0.78, 0.74, 1.0),
  /** Calm-phase dorsal hourglass marking. */
  MARKING_CALM: new BABYLON.Color3(0.34, 0.27, 0.62),
  /** Calm claw-tip accent (dim cold violet); lime only while winding up an attack. */
  CLAW_CALM: new BABYLON.Color3(0.2, 0.17, 0.4)
} as const;

/**
 * Pose state written by the dressing system's pose driver each sim tick and read by the
 * leg IK at render time. Visual only: the gameplay radius/hitbox never changes.
 */
export interface WeaverPoseState {
  /** Spring-driven wind-up: > 0 anticipation pose, < 0 follow-through snap after release. */
  windup: number;
  windupVel: number;
  /** Raw contract progress (0..1) of the current wind-up. */
  progress: number;
  kind: "NONE" | "VOLLEY" | "STRIKE" | "SHOCKWAVE";
  /** Unit vector (world XY) from the Weaver toward its attack target (the larva). */
  aimX: number;
  aimY: number;
  /** 0..1 imminence tremble in the last stretch of a wind-up. */
  tremble: number;
  /** 0..1 berserk blend (agitated body language). */
  berserk: number;
  /** 0..1 dash-thrust blend and its unit world direction. */
  thrust: number;
  thrustDirX: number;
  thrustDirY: number;
  /** 0..1 death curl. */
  defeated: number;
  clock: number;
}

export function createWeaverPoseState(): WeaverPoseState {
  return {
    windup: 0,
    windupVel: 0,
    progress: 0,
    kind: "NONE",
    aimX: 0,
    aimY: -1,
    tremble: 0,
    berserk: 0,
    thrust: 0,
    thrustDirX: 0,
    thrustDirY: -1,
    defeated: 0,
    clock: 0
  };
}

/** Per-leg rest data stored on each `leg_root_*` node (read by LegJointAnimationSystem). */
export interface WeaverLegMeta {
  sideSign: number;
  index: number;
  basePositionZ: number;
  /** Hip position in Weaver-mesh local space. */
  hipLocal: BABYLON.Vector3;
  /** Rest foot (claw tip) target in Weaver-mesh local space. */
  restFootLocal: BABYLON.Vector3;
  femurLength: number;
  tibiaLength: number;
  tarsusLength: number;
  /** Rest tarsus curl (radians, unsigned; mirrored per side). */
  curl: number;
}

export interface WeaverRimBinding {
  plugin: CharacterRimMaterialPlugin;
  baseIntensity: number;
}

/** Handles the dressing system drives for hit flash, dark-state rim and berserk. */
export interface WeaverVisualRig {
  rims: WeaverRimBinding[];
  pose: WeaverPoseState;
  clawMaterial: BABYLON.PBRMaterial;
  eyeMaterial: BABYLON.PBRMaterial;
  eyes: BABYLON.Mesh[];
  markingMaterial: BABYLON.PBRMaterial;
  /** Additive glow over the hourglass: the wind-up tell's bloom (hidden while calm). */
  hourglassGlow: BABYLON.Mesh;
  hourglassGlowMaterial: BABYLON.StandardMaterial;
  crackMaterial: BABYLON.PBRMaterial;
  cracks: BABYLON.Mesh[];
  auraGlow: BABYLON.Mesh;
  auraGlowMaterial: BABYLON.StandardMaterial;
  auraRing: BABYLON.Mesh;
  auraRingMaterial: BABYLON.StandardMaterial;
}

export function getWeaverVisualRig(node: BABYLON.Node | null | undefined): WeaverVisualRig | null {
  const meta = node?.metadata as { weaverRig?: WeaverVisualRig } | null | undefined;
  return meta?.weaverRig ?? null;
}

interface CustomPBRMaterial extends BABYLON.PBRMaterial {
  _shearPlugin?: SilkMaterialPlugin;
}

interface LegSpec {
  hipX: number;
  hipY: number;
  footX: number;
  footY: number;
  femur: number;
  tibia: number;
  tarsus: number;
  /** Femur base radius (in Weaver radii). */
  width: number;
  curl: number;
}

/**
 * Tapered, slightly bulged chitin segment (surface of revolution along +Y, base at the
 * origin) with a joint knob at its far end and a few spines on its outer edge, merged
 * into one draw call.
 */
function createLegBone(
  scene: BABYLON.Scene,
  name: string,
  length: number,
  r0: number,
  rMid: number,
  r1: number,
  knobRadius: number,
  spineCount: number,
  spineLength: number,
  sideSign: number,
  material: BABYLON.Material
): BABYLON.Mesh {
  const shape: BABYLON.Vector3[] = [new BABYLON.Vector3(0, 0, 0)];
  const steps = 8;
  const bulge = rMid - (r0 + r1) * 0.5;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Slight flare just past the base reads as a separate plate, not a pipe.
    const flare = t < 0.15 ? (0.15 - t) * 0.6 * r0 : 0;
    const r = r0 + (r1 - r0) * t + bulge * Math.sin(Math.PI * t) + flare;
    shape.push(new BABYLON.Vector3(r, t * length, 0));
  }
  shape.push(new BABYLON.Vector3(0, length, 0));
  const parts: BABYLON.Mesh[] = [
    BABYLON.MeshBuilder.CreateLathe(`${name}_seg`, { shape, tessellation: 8 }, scene)
  ];

  if (knobRadius > 0) {
    const knob = BABYLON.MeshBuilder.CreateSphere(
      `${name}_knob`,
      { diameterX: knobRadius * 2, diameterY: knobRadius * 1.7, diameterZ: knobRadius * 1.8, segments: 8 },
      scene
    );
    knob.position.set(0, length, 0);
    parts.push(knob);
  }

  // Spines on the outer (top) edge: local -X for right legs, +X for left legs.
  for (let k = 0; k < spineCount; k++) {
    const t = 0.3 + (0.55 * k) / Math.max(1, spineCount - 1);
    const rAt = r0 + (r1 - r0) * t + bulge * Math.sin(Math.PI * t);
    const spine = BABYLON.MeshBuilder.CreateCylinder(
      `${name}_spine_${k}`,
      { height: spineLength, diameterTop: 0, diameterBottom: rAt * 0.55, tessellation: 4 },
      scene
    );
    spine.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, spineLength / 2, 0));
    spine.rotation.z = sideSign * 0.95;
    spine.position.set(-sideSign * rAt * 0.75, t * length, 0);
    parts.push(spine);
  }

  const merged = BABYLON.Mesh.MergeMeshes(parts, true, true);
  const bone = merged ?? parts[0];
  bone.name = name;
  bone.material = material;
  return bone;
}

/** Hooked claw: a curved cone whose base sits at the origin, pointing along +Y. */
function createClaw(
  scene: BABYLON.Scene,
  name: string,
  length: number,
  baseRadius: number,
  sideSign: number,
  material: BABYLON.Material
): BABYLON.Mesh {
  const path: BABYLON.Vector3[] = [];
  const steps = 5;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Hook inward/down (clockwise for right legs, mirrored for left).
    path.push(new BABYLON.Vector3(sideSign * length * 0.32 * t * t, length * t, 0));
  }
  const claw = BABYLON.MeshBuilder.CreateTube(
    name,
    {
      path,
      radiusFunction: (i: number) => baseRadius * (1 - i / steps) + 0.002,
      tessellation: 5,
      cap: BABYLON.Mesh.CAP_START
    },
    scene
  );
  claw.material = material;
  return claw;
}

function createWeaverMaterial(
  name: string,
  scene: BABYLON.Scene,
  color: BABYLON.Color3,
  metallic: number,
  roughness: number,
  enableClearCoat: boolean = false,
  options?: { shear?: boolean; gradient?: boolean; noise?: boolean }
): CustomPBRMaterial {
  const mat = new BABYLON.PBRMaterial(name, scene) as CustomPBRMaterial;
  mat.albedoColor = color;
  mat.metallic = metallic;
  mat.roughness = roughness;

  if (enableClearCoat) {
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.95;
    mat.clearCoat.roughness = 0.02;
  }

  mat.enableSpecularAntiAliasing = true;
  mat.forceIrradianceInFragment = true;

  const shearPlugin = new SilkMaterialPlugin(mat, {
    shear: options?.shear ?? true,
    gradient: options?.gradient ?? false,
    noise: options?.noise ?? false
  });
  mat._shearPlugin = shearPlugin;

  return mat;
}

export async function createWeaverVisualMesh(
  scene: BABYLON.Scene,
  radius: number,
  subdivisions: number,
  registerShadowCaster?: (mesh: BABYLON.AbstractMesh) => void
): Promise<BABYLON.Mesh> {
  const wMesh = BABYLON.MeshBuilder.CreateIcoSphere(
    "weaverVisual",
    { radius, subdivisions },
    scene
  );

  if (radius > 0) {
    const positions = wMesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    if (positions) {
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i];
        const y = positions[i + 1];
        const z = positions[i + 2];
        if (y < 0) {
          const r_sphere = Math.sqrt(Math.max(0, radius * radius - y * y));
          if (r_sphere > 0.05) {
            const r_cone = radius * (1.0 + y / radius);
            const scaleFactor = Math.min(r_cone / r_sphere, 4.0);
            positions[i] = x * scaleFactor;
            positions[i + 2] = z * scaleFactor;
          } else {
            positions[i] = 0;
            positions[i + 2] = 0;
          }
        }
      }
      wMesh.setVerticesData(BABYLON.VertexBuffer.PositionKind, positions);
      const normals: number[] = [];
      const indices = wMesh.getIndices();
      if (indices) {
        BABYLON.VertexData.ComputeNormals(positions, indices, normals);
        wMesh.setVerticesData(BABYLON.VertexBuffer.NormalKind, normals);
      }
    }
  }

  const wc = ARENA_CONFIG.ENTITY_COLORS.WEAVER_ALBEDO;
  const wMat = new BABYLON.PBRMaterial("weaverMat", scene);
  wMat.albedoColor = new BABYLON.Color3(wc.r, wc.g, wc.b);
  wMat.metallic = VISUAL_JUICE_CONFIG.MATERIALS.WEAVER.METALLIC;
  wMat.roughness = VISUAL_JUICE_CONFIG.MATERIALS.WEAVER.ROUGHNESS;
  wMat.clearCoat.isEnabled = true;
  wMat.clearCoat.intensity = VISUAL_JUICE_CONFIG.MATERIALS.WEAVER.CLEAR_COAT_INTENSITY;
  wMat.clearCoat.roughness = VISUAL_JUICE_CONFIG.MATERIALS.WEAVER.CLEAR_COAT_ROUGHNESS;
  wMesh.material = wMat;
  const shearPlugin = new SilkMaterialPlugin(wMat, { shear: true });
  (wMat as BABYLON.PBRMaterial & { _shearPlugin?: SilkMaterialPlugin })._shearPlugin = shearPlugin;

  await decorateWeaverVisual(scene, wMesh, radius, registerShadowCaster);
  return wMesh;
}

export async function decorateWeaverVisual(
  scene: BABYLON.Scene,
  wMesh: BABYLON.Mesh,
  radius: number,
  registerShadowCaster?: (mesh: BABYLON.AbstractMesh) => void
): Promise<void> {
  wMesh.isVisible = false;

  const childMeshes = wMesh.getChildMeshes();
  for (let i = 0; i < childMeshes.length; i++) {
    childMeshes[i].dispose();
  }

  removeMeshFromShadows(wMesh, scene);

  const textureGen = new ProceduralTextureGenerator();

  const imperialPurple = new BABYLON.Color3(
    ARENA_CONFIG.ENTITY_COLORS.WEAVER_ALBEDO.r,
    ARENA_CONFIG.ENTITY_COLORS.WEAVER_ALBEDO.g,
    ARENA_CONFIG.ENTITY_COLORS.WEAVER_ALBEDO.b
  );

  const carapaceMat = createWeaverMaterial("carapaceMat", scene, imperialPurple, 0.98, 0.06, true);
  const shellMat = createWeaverMaterial("carapaceUpperMat", scene, imperialPurple, 0.95, 0.08, true, {
    shear: true,
    gradient: true
  });
  const legMat = createWeaverMaterial(
    "legMat",
    scene,
    new BABYLON.Color3(0.06, 0.0, 0.1),
    0.98,
    0.05,
    false
  );
  const footMat = createWeaverMaterial("footMat", scene, imperialPurple, 0.98, 0.06, true);

  await Promise.all([
    applyProceduralTextures(textureGen, "carapaceShell", scene, carapaceMat, {
      resolution: 512,
      noiseScale: 18.0,
      bumpStrength: 1.65,
      baseColor: imperialPurple,
      roughnessMin: 0.05,
      roughnessMax: 0.15,
      metallic: 0.98,
      ridgeStrength: 0.13,
      ridgeScale: 0.54,
      ridgeDirectionX: 0.25,
      ridgeDirectionY: 1.0,
      colorVariation: 0.16
    }),
    applyProceduralTextures(textureGen, "carapaceUpper", scene, shellMat, {
      resolution: 512,
      noiseScale: 16.0,
      bumpStrength: 1.85,
      baseColor: new BABYLON.Color3(imperialPurple.r * 1.6, imperialPurple.g, imperialPurple.b * 1.6),
      roughnessMin: 0.05,
      roughnessMax: 0.15,
      metallic: 0.95,
      ridgeStrength: 0.18,
      ridgeScale: 0.48,
      ridgeDirectionX: 0.12,
      ridgeDirectionY: 1.0,
      colorVariation: 0.18
    }),
    applyProceduralTextures(textureGen, "legScratches", scene, legMat, {
      resolution: 256,
      noiseScale: 26.0,
      bumpStrength: 1.55,
      baseColor: new BABYLON.Color3(0.06, 0.0, 0.1),
      roughnessMin: 0.03,
      roughnessMax: 0.12,
      metallic: 0.98,
      ridgeStrength: 0.22,
      ridgeScale: 1.15,
      ridgeDirectionX: 0.08,
      ridgeDirectionY: 1.0,
      colorVariation: 0.12
    }),
    applyProceduralTextures(textureGen, "carapaceShell", scene, footMat, {
      resolution: 512,
      noiseScale: 18.0,
      bumpStrength: 1.65,
      baseColor: imperialPurple,
      roughnessMin: 0.05,
      roughnessMax: 0.15,
      metallic: 0.98,
      ridgeStrength: 0.13,
      ridgeScale: 0.54,
      ridgeDirectionX: 0.25,
      ridgeDirectionY: 1.0,
      colorVariation: 0.16
    })
  ]);

  const eyeMat = new BABYLON.PBRMaterial("weaverEyeMat", scene);
  eyeMat.albedoColor = new BABYLON.Color3(0.0, 0.0, 0.0);
  eyeMat.emissiveColor = new BABYLON.Color3(1.0, 0.0, 0.0);
  eyeMat.metallic = 0.0;
  eyeMat.roughness = 1.0;

  const abdomen = BABYLON.MeshBuilder.CreateSphere(
    "weaver_abdomen",
    { diameterX: radius * 1.38, diameterY: radius * 1.55, diameterZ: radius * 0.64, segments: 24 },
    scene
  );
  abdomen.position.set(0, -radius * 0.42, -radius * 0.035);
  abdomen.material = shellMat;
  abdomen.parent = wMesh;
  // Pose tilt/squash pivots on the spinneret tip, so the tether anchor and the
  // projectile charge point (both read from this tip) never drift during a wind-up.
  abdomen.setPivotPoint(new BABYLON.Vector3(0, -radius * 0.775, 0));

  const positions = abdomen.getVerticesData(BABYLON.VertexBuffer.PositionKind);
  const halfY = radius * 0.75;
  if (positions) {
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i];
      const y = positions[i + 1];
      const z = positions[i + 2];

      if (y < 0) {
        const normY = y / halfY;
        const r_sphere = Math.sqrt(Math.max(0, 1.0 - normY * normY));
        if (r_sphere > 0.05) {
          const r_cone = 1.0 + normY;
          const scaleFactor = Math.min(r_cone / r_sphere, 4.0);
          positions[i] = x * scaleFactor;
          positions[i + 2] = z * scaleFactor;
        } else {
          positions[i] = 0;
          positions[i + 2] = 0;
        }
      }
    }
    abdomen.setVerticesData(BABYLON.VertexBuffer.PositionKind, positions);
    const normals: number[] = [];
    const indices = abdomen.getIndices();
    if (indices) {
      BABYLON.VertexData.ComputeNormals(positions, indices, normals);
      abdomen.setVerticesData(BABYLON.VertexBuffer.NormalKind, normals);
    }
  }

  const cephalothorax = BABYLON.MeshBuilder.CreateSphere(
    "weaver_cephalothorax",
    { diameterX: radius * 1.06, diameterY: radius * 0.84, diameterZ: radius * 0.5, segments: 20 },
    scene
  );
  cephalothorax.position.set(0, radius * 0.08, -radius * 0.055);
  cephalothorax.material = carapaceMat;
  cephalothorax.parent = wMesh;

  const head = BABYLON.MeshBuilder.CreateSphere(
    "weaver_head",
    { diameterX: radius * 0.76, diameterY: radius * 0.48, diameterZ: radius * 0.45, segments: 18 },
    scene
  );
  head.position.set(0, radius * 0.42, -radius * 0.08);
  head.material = carapaceMat;
  head.parent = wMesh;

  const eyeOffsets = [
    { x: -0.15, y: 0.02, z: -0.36 },
    { x: 0.15, y: 0.02, z: -0.36 },
    { x: -0.06, y: 0.11, z: -0.4 },
    { x: 0.06, y: 0.11, z: -0.4 },
    { x: -0.24, y: 0.07, z: -0.31 },
    { x: 0.24, y: 0.07, z: -0.31 }
  ];

  const a = radius * 0.38;
  const b = radius * 0.24;
  const c = radius * 0.225;
  const eyeRadius = radius * 0.048;

  const eyeMeshes: BABYLON.Mesh[] = [];
  eyeOffsets.forEach((offset, idx) => {
    const eye = BABYLON.MeshBuilder.CreateSphere(
      `weaver_eye_${idx}`,
      { diameter: eyeRadius * 2.0 },
      scene
    );

    const ox = offset.x * radius;
    const oy = offset.y * radius;
    const oz = offset.z * radius;

    const sum = (ox * ox) / (a * a) + (oy * oy) / (b * b) + (oz * oz) / (c * c);
    const k = 1.0 / Math.sqrt(sum || 1.0);

    const sx = ox * k;
    const sy = oy * k;
    const sz = oz * k;

    const nx = sx / (a * a);
    const ny = sy / (b * b);
    const nz = sz / (c * c);
    const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1.0;
    const dx = nx / nLen;
    const dy = ny / nLen;
    const dz = nz / nLen;

    const recessAmt = eyeRadius * 0.5;
    const px = sx - dx * recessAmt;
    const py = sy - dy * recessAmt;
    const pz = sz - dz * recessAmt;

    eye.position.set(px, py, pz);
    eye.material = eyeMat;
    eye.parent = head;
    eyeMeshes.push(eye);
  });

  // Claw tips: dim cold violet at rest, driven per frame (lime wind-up, red-orange berserk).
  const clawMat = new BABYLON.PBRMaterial("weaverClawMat", scene);
  clawMat.albedoColor = new BABYLON.Color3(0.02, 0.015, 0.03);
  clawMat.emissiveColor = WEAVER_VISUAL_DRESSING.CLAW_CALM.clone();
  clawMat.metallic = 0.2;
  clawMat.roughness = 0.35;

  // Segmented spider legs: femur (purple chitin) -> tibia (black) -> metatarsus/tarsus
  // (purple) -> hooked claw, with joint knobs and edge spines. All joints bend in the
  // screen plane so the IK reads exactly from the side-on camera.
  const legSpecs: LegSpec[] = [
    { hipX: 0.36, hipY: 0.3, footX: 1.46, footY: 1.16, femur: 0.68, tibia: 0.6, tarsus: 0.46, width: 0.074, curl: 0.5 },
    { hipX: 0.47, hipY: 0.1, footX: 1.84, footY: 0.36, femur: 0.72, tibia: 0.58, tarsus: 0.42, width: 0.072, curl: 0.45 },
    { hipX: 0.47, hipY: -0.12, footX: 1.8, footY: -0.52, femur: 0.7, tibia: 0.56, tarsus: 0.4, width: 0.07, curl: 0.45 },
    { hipX: 0.34, hipY: -0.32, footX: 1.42, footY: -1.14, femur: 0.66, tibia: 0.6, tarsus: 0.44, width: 0.066, curl: 0.5 }
  ];

  for (let side = 0; side < 2; side++) {
    const sideSign = side === 0 ? -1 : 1;
    for (let l = 0; l < 4; l++) {
      const spec = legSpecs[l];
      const hipX = sideSign * spec.hipX * radius;
      const hipY = spec.hipY * radius;
      const w = spec.width * radius;
      const femurLength = spec.femur * radius;
      const tibiaLength = spec.tibia * radius;
      const tarsusLength = spec.tarsus * radius;

      const legRoot = new BABYLON.TransformNode(`leg_root_${sideSign}_${l}`, scene);
      legRoot.parent = wMesh;
      // Back pairs sit a touch deeper so overlapping legs layer instead of z-fighting.
      legRoot.position.set(hipX, hipY, radius * (-0.17 + l * 0.025));

      const coxa = createLegBone(
        scene,
        `coxa_${sideSign}_${l}`,
        femurLength,
        w,
        w * 1.12,
        w * 0.72,
        w * 0.86,
        2,
        radius * 0.1,
        sideSign,
        carapaceMat
      );
      coxa.parent = legRoot;

      const tibia = createLegBone(
        scene,
        `tibia_${sideSign}_${l}`,
        tibiaLength,
        w * 0.66,
        w * 0.74,
        w * 0.48,
        w * 0.6,
        3,
        radius * 0.085,
        sideSign,
        legMat
      );
      tibia.position.set(0, femurLength, 0);
      tibia.parent = coxa;

      const foot = createLegBone(
        scene,
        `foot_${sideSign}_${l}`,
        tarsusLength,
        w * 0.44,
        w * 0.4,
        w * 0.24,
        0,
        0,
        0,
        sideSign,
        footMat
      );
      foot.position.set(0, tibiaLength, 0);
      foot.rotation.z = -sideSign * spec.curl;
      foot.parent = tibia;

      const claw = createClaw(
        scene,
        `foot_claw_${sideSign}_${l}`,
        radius * 0.13,
        w * 0.3,
        sideSign,
        clawMat
      );
      claw.position.set(0, tarsusLength * 0.97, 0);
      claw.isPickable = false;
      claw.parent = foot;

      // Rest pose: straight IK solution is applied by LegJointAnimationSystem each frame.
      const restFootLocal = new BABYLON.Vector3(sideSign * spec.footX * radius, spec.footY * radius, 0);
      const legMeta: WeaverLegMeta = {
        sideSign,
        index: l,
        basePositionZ: legRoot.position.z,
        hipLocal: new BABYLON.Vector3(hipX, hipY, legRoot.position.z),
        restFootLocal,
        femurLength,
        tibiaLength,
        tarsusLength,
        curl: spec.curl
      };
      legRoot.metadata = legMeta;

      // Static fallback pose until the first IK pass: femur up-out, tibia down-out.
      coxa.rotation.z = -sideSign * 0.55;
      tibia.rotation.z = -sideSign * 1.6;
    }
  }

  wMesh.getChildMeshes().forEach((mesh) => {
    if (
      mesh.name.includes("weaver_eye") ||
      mesh.name.includes("spinneret_glow") ||
      mesh.name.includes("foot_")
    ) {
      mesh.receiveShadows = false;
    } else {
      mesh.receiveShadows = true;
      if (registerShadowCaster) {
        registerShadowCaster(mesh);
      }
    }
  });

  // ── Silhouette + state dressing (added after shadow registration) ────────
  const dressing = WEAVER_VISUAL_DRESSING;
  const rimFor = (
    mat: BABYLON.Material,
    intensity: number,
    power: number,
    flashTint: number,
    flashBoost: number,
    keyIntensity: number,
    keyGloss: number
  ): WeaverRimBinding => ({
    plugin: new CharacterRimMaterialPlugin(mat, {
      rimColor: dressing.RIM_COLOR,
      rimIntensity: intensity,
      rimPower: power,
      flashBodyTint: flashTint,
      flashRimBoost: flashBoost,
      keyColor: dressing.KEY_COLOR,
      keyIntensity,
      keyGlossPower: keyGloss,
      keyWrap: 0.07
    }),
    baseIntensity: intensity
  });
  // Thin legs are almost all "rim", so they get a gentler flash to keep the body readable.
  const rims: WeaverRimBinding[] = [
    rimFor(carapaceMat, dressing.RIM_CARAPACE, dressing.RIM_POWER, 0.035, 1.3, dressing.KEY_CARAPACE, 34),
    rimFor(shellMat, dressing.RIM_CARAPACE, dressing.RIM_POWER, 0.035, 1.3, dressing.KEY_CARAPACE, 30),
    rimFor(legMat, dressing.RIM_LEGS, dressing.RIM_POWER - 0.4, 0.015, 0.5, dressing.KEY_LEGS, 22),
    rimFor(footMat, dressing.RIM_FEET, dressing.RIM_POWER - 0.2, 0.015, 0.55, dressing.KEY_LEGS, 22)
  ];

  eyeMat.emissiveColor = dressing.EYE_CALM.clone();

  const rng = createCharacterRng(0x3b1f);

  // Abdomen surface sampler matching the cone deformation applied above.
  const abA = radius * 0.69;
  const abB = radius * 0.775;
  const abC = radius * 0.32;
  const abHalfY = radius * 0.75;
  const abdomenPoint = (u: number, v: number, lift: number): BABYLON.Vector3 => {
    const ny = Math.max(-0.98, Math.min(0.98, v));
    const ring = Math.sqrt(1 - ny * ny);
    const nx = Math.max(-0.98, Math.min(0.98, u)) * ring;
    const nz = -Math.sqrt(Math.max(0, 1 - ny * ny - nx * nx));
    let x = nx * abA;
    const y = ny * abB;
    let z = nz * abC;
    if (y < 0) {
      const normY = y / abHalfY;
      const rs = Math.sqrt(Math.max(0, 1 - normY * normY));
      if (rs > 0.05) {
        const scale = Math.min((1 + normY) / rs, 4.0);
        x *= scale;
        z *= scale;
      } else {
        x = 0;
        z = 0;
      }
    }
    return new BABYLON.Vector3(x * (1 + lift), y, z - lift * radius);
  };

  const thA = radius * 0.53;
  const thB = radius * 0.42;
  const thC = radius * 0.25;
  const thoraxPoint = (u: number, v: number, lift: number): BABYLON.Vector3 => {
    const ny = Math.max(-0.98, Math.min(0.98, v));
    const ring = Math.sqrt(1 - ny * ny);
    const nx = Math.max(-0.98, Math.min(0.98, u)) * ring;
    const nz = -Math.sqrt(Math.max(0, 1 - ny * ny - nx * nx));
    return new BABYLON.Vector3(nx * thA * (1 + lift), ny * thB, nz * thC - lift * radius);
  };

  // Hourglass marking: dim lavender in calm, blazing red-orange in berserk.
  const markingMat = new BABYLON.PBRMaterial("weaverMarkingMat", scene);
  markingMat.unlit = true;
  markingMat.albedoColor = new BABYLON.Color3(0, 0, 0);
  markingMat.emissiveColor = dressing.MARKING_CALM.clone();
  markingMat.backFaceCulling = false;

  const hourglassRows: BABYLON.Vector3[][] = [];
  const hgTop = 0.2;
  const hgBottom = -0.62;
  const hgCenter = (hgTop + hgBottom) * 0.5;
  const hgHalf = (hgTop - hgBottom) * 0.5;
  const rowCount = 14;
  for (let r = 0; r <= rowCount; r++) {
    const v = hgTop + (hgBottom - hgTop) * (r / rowCount);
    const d = Math.abs(v - hgCenter) / hgHalf;
    const w = 0.06 + 0.34 * Math.pow(d, 1.15);
    const row: BABYLON.Vector3[] = [];
    for (let c = 0; c <= 8; c++) {
      const u = -w + (2 * w * c) / 8;
      row.push(abdomenPoint(u, v, 0.022));
    }
    hourglassRows.push(row);
  }
  const hourglass = BABYLON.MeshBuilder.CreateRibbon(
    "weaver_hourglass_marking",
    { pathArray: hourglassRows, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
    scene
  );
  hourglass.material = markingMat;
  hourglass.isPickable = false;
  hourglass.parent = abdomen;

  // Wind-up bloom: a soft additive glow just in front of the hourglass, driven by the
  // dressing system (brighter and faster-pulsing as the attack nears release).
  const hourglassGlowMat = createCharacterGlowMaterial(
    "weaverHourglassGlowMat",
    scene,
    getCharacterSoftGlowTexture(scene),
    new BABYLON.Color3(0.875, 0.996, 0.0),
    0.0
  );
  const hourglassGlow = BABYLON.MeshBuilder.CreatePlane(
    "weaver_hourglass_glow",
    { width: radius * 0.8, height: radius * 1.0 },
    scene
  );
  hourglassGlow.position.copyFrom(abdomenPoint(0, hgCenter, 0.1));
  hourglassGlow.material = hourglassGlowMat;
  hourglassGlow.isPickable = false;
  hourglassGlow.parent = abdomen;
  hourglassGlow.setEnabled(false);

  // Berserk cracks: jagged glowing veins radiating from the hourglass and across the thorax.
  const crackMat = new BABYLON.PBRMaterial("weaverCrackMat", scene);
  crackMat.unlit = true;
  crackMat.albedoColor = new BABYLON.Color3(0, 0, 0);
  crackMat.emissiveColor = dressing.BERSERK_COLOR.clone();

  const buildCracks = (
    name: string,
    surface: (u: number, v: number, lift: number) => BABYLON.Vector3,
    count: number,
    centerV: number,
    spreadV: number,
    stepLen: number,
    tubeRadius: number
  ): BABYLON.Mesh | null => {
    const tubes: BABYLON.Mesh[] = [];
    for (let c = 0; c < count; c++) {
      const side = c % 2 === 0 ? -1 : 1;
      let u = side * (0.08 + rng() * 0.22);
      let v = centerV + (rng() - 0.5) * spreadV;
      let angle = (side > 0 ? 0 : Math.PI) + (rng() - 0.5) * 1.4;
      const pts: BABYLON.Vector3[] = [surface(u, v, 0.03)];
      const steps = 6 + Math.floor(rng() * 4);
      let branch: BABYLON.Vector3[] | null = null;
      for (let st = 0; st < steps; st++) {
        angle += (rng() - 0.5) * 1.1;
        u += Math.cos(angle) * stepLen;
        v += Math.sin(angle) * stepLen * 0.8;
        if (Math.abs(u) > 0.9 || Math.abs(v) > 0.92) break;
        pts.push(surface(u, v, 0.03));
        if (st === 2 && branch === null) {
          branch = [surface(u, v, 0.03)];
          let bu = u;
          let bv = v;
          let ba = angle + (rng() < 0.5 ? 0.9 : -0.9);
          for (let b = 0; b < 3; b++) {
            ba += (rng() - 0.5) * 0.8;
            bu += Math.cos(ba) * stepLen * 0.8;
            bv += Math.sin(ba) * stepLen * 0.65;
            if (Math.abs(bu) > 0.9 || Math.abs(bv) > 0.92) break;
            branch.push(surface(bu, bv, 0.03));
          }
        }
      }
      if (pts.length >= 2) {
        tubes.push(
          BABYLON.MeshBuilder.CreateTube(
            `${name}_${c}`,
            { path: pts, radius: tubeRadius, tessellation: 4, cap: BABYLON.Mesh.NO_CAP },
            scene
          )
        );
      }
      if (branch && branch.length >= 2) {
        tubes.push(
          BABYLON.MeshBuilder.CreateTube(
            `${name}_${c}_b`,
            { path: branch, radius: tubeRadius * 0.7, tessellation: 4, cap: BABYLON.Mesh.NO_CAP },
            scene
          )
        );
      }
    }
    if (tubes.length === 0) return null;
    const merged = BABYLON.Mesh.MergeMeshes(tubes, true, true);
    if (merged) merged.name = name;
    return merged;
  };

  const cracks: BABYLON.Mesh[] = [];
  const abdomenCracks = buildCracks(
    "weaver_berserk_cracks_abdomen",
    abdomenPoint,
    8,
    hgCenter,
    0.7,
    0.13,
    radius * 0.02
  );
  if (abdomenCracks) {
    abdomenCracks.parent = abdomen;
    cracks.push(abdomenCracks);
  }
  const thoraxCracks = buildCracks(
    "weaver_berserk_cracks_thorax",
    thoraxPoint,
    4,
    -0.1,
    0.5,
    0.16,
    radius * 0.016
  );
  if (thoraxCracks) {
    thoraxCracks.parent = cephalothorax;
    cracks.push(thoraxCracks);
  }
  cracks.forEach((m) => {
    m.material = crackMat;
    m.isPickable = false;
    m.setEnabled(false);
  });

  // Berserk aura: soft red-orange glow + expanding heartbeat ring behind the body.
  const auraGlowMat = createCharacterGlowMaterial(
    "weaverAuraGlowMat",
    scene,
    getCharacterSoftGlowTexture(scene),
    dressing.BERSERK_COLOR,
    0.0
  );
  const auraGlow = BABYLON.MeshBuilder.CreatePlane(
    "weaver_berserk_aura",
    { size: radius * 4.2 },
    scene
  );
  // Close behind the body (z just past the chitin) so it never sinks behind the backdrop.
  auraGlow.position.set(0, -radius * 0.12, radius * 0.12);
  auraGlow.material = auraGlowMat;
  auraGlow.isPickable = false;
  auraGlow.parent = wMesh;
  auraGlow.setEnabled(false);

  const auraRingMat = createCharacterGlowMaterial(
    "weaverAuraRingMat",
    scene,
    getCharacterHaloRingTexture(scene),
    dressing.BERSERK_COLOR,
    0.0
  );
  const auraRing = BABYLON.MeshBuilder.CreatePlane(
    "weaver_berserk_halo",
    { size: radius * 3.4 },
    scene
  );
  auraRing.position.set(0, -radius * 0.05, radius * 0.1);
  auraRing.material = auraRingMat;
  auraRing.isPickable = false;
  auraRing.parent = wMesh;
  auraRing.setEnabled(false);

  const rig: WeaverVisualRig = {
    rims,
    pose: createWeaverPoseState(),
    clawMaterial: clawMat,
    eyeMaterial: eyeMat,
    eyes: eyeMeshes,
    markingMaterial: markingMat,
    hourglassGlow,
    hourglassGlowMaterial: hourglassGlowMat,
    crackMaterial: crackMat,
    cracks,
    auraGlow,
    auraGlowMaterial: auraGlowMat,
    auraRing,
    auraRingMaterial: auraRingMat
  };
  if (!wMesh.metadata) wMesh.metadata = {};
  wMesh.metadata.weaverRig = rig;
}
