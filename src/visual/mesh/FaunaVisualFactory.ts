import * as BABYLON from "@babylonjs/core";
import {
  createCharacterGlowMaterial,
  getCharacterHaloRingTexture,
  getCharacterSoftGlowTexture
} from "./CharacterGlowTextures";
import { CharacterRimMaterialPlugin } from "./CharacterRimMaterialPlugin";

type HealthBugVariant = "NORMAL" | "SPIKED_TOP" | "SPIKED_RIGHT" | "SPIKED_BOTTOM" | "SPIKED_LEFT";

/**
 * Fauna shape + colour language (visual only; gameplay sizes live in the bug systems).
 *  - Health bug: plump nectar firefly, warm green-gold glow, a glowing PLUS glyph on its sac.
 *    Spiked variants carry a fan of long hot-red thorns and a pulsing red warning ring on
 *    the spiked side while armed; their PLUS sits on the safe half and dims until disarmed.
 *  - Wall bug: broad, flat, armoured isopod hugging the wall; near-black plates with a crisp
 *    pale bone-amber rim + contour line (separates from ANY wall palette, teal or berserk
 *    red) and a saw-row of ember serrations along its open edge.
 *  - Spike bug: tall, narrow, glossy-black walker with an urchin fan of hot-red needles,
 *    outlined by the same pale hazard contour.
 */
export const FAUNA_VISUAL = {
  HEALTH_NECTAR_ALBEDO: new BABYLON.Color3(0.7, 0.86, 0.22),
  /** Warm green-gold "restore" sac: softer than the hero, never teal. */
  HEALTH_NECTAR_EMISSIVE: new BABYLON.Color3(0.5, 0.66, 0.08),
  HEALTH_GLOW: new BABYLON.Color3(0.82, 1.0, 0.3),
  HEALTH_GLOW_ALPHA: 0.2,
  /** The PLUS glyph: the one icon no hazard shares. */
  HEALTH_PLUS: new BABYLON.Color3(1.45, 1.36, 0.72),
  /** PLUS while the thorns are armed: a dim cue, the thorns are the read. */
  HEALTH_PLUS_ARMED: new BABYLON.Color3(0.36, 0.34, 0.16),
  /** Visual scale of the whole health bug: about the larva's size, never bigger. */
  HEALTH_BUG_SCALE: 1.02,
  HEALTH_SHELL: new BABYLON.Color3(0.05, 0.07, 0.04),
  /**
   * Armed thorns: hot red, bright enough to bloom (danger language). Linear values with a
   * tiny green share, so ACES tone mapping keeps them red instead of washing them salmon.
   */
  HEALTH_SPIKE: new BABYLON.Color3(1.8, 0.07, 0.035),
  /** Armed glow + pulsing warning ring (replaces the green glow while the thorns are out). */
  HEALTH_ARMED_GLOW: new BABYLON.Color3(1.0, 0.2, 0.08),
  HEALTH_ARMED_GLOW_ALPHA: 0.32,
  HEALTH_WARN_RING: new BABYLON.Color3(1.0, 0.16, 0.06),
  /** Thorn fan: count, half-angle (radians) and lengths in bug-local units. */
  HEALTH_THORN_COUNT: 7,
  HEALTH_THORN_SPREAD: 1.15,
  HEALTH_THORN_LONG: 0.98,
  HEALTH_THORN_SHORT: 0.66,
  /** Offset of the PLUS toward the safe half on spiked variants. */
  HEALTH_PLUS_SAFE_SHIFT: 0.17,
  /** Wall bug: near-black neutral plates (no warm albedo for berserk red light to turn brown). */
  WALL_BUG_PLATE: new BABYLON.Color3(0.026, 0.022, 0.026),
  /** Pale bone-amber rim: high value, low saturation, so it reads on teal AND red walls. */
  WALL_BUG_RIM: new BABYLON.Color3(1.0, 0.84, 0.64),
  WALL_BUG_RIM_INTENSITY: 0.95,
  WALL_BUG_SERRATION: new BABYLON.Color3(1.55, 0.5, 0.06),
  /** Serrations during berserk: hot yellow-orange so they pop above red walls. */
  WALL_BUG_SERRATION_BERSERK: new BABYLON.Color3(2.3, 0.6, 0.07),
  WALL_BUG_GRIP: new BABYLON.Color3(0.34, 0.23, 0.11),
  /** Hazard contour (inverted hull) around wall + spike bugs. */
  HAZARD_CONTOUR: new BABYLON.Color3(0.86, 0.68, 0.48),
  HAZARD_CONTOUR_BERSERK: new BABYLON.Color3(1.02, 0.8, 0.56),
  WALL_BUG_CONTOUR_WIDTH: 0.12,
  SPIKE_BUG_CONTOUR_WIDTH: 0.085,
  SPIKE_BUG_CARAPACE: new BABYLON.Color3(0.03, 0.028, 0.04),
  SPIKE_BUG_RIM: new BABYLON.Color3(0.6, 0.58, 1.0),
  SPIKE_BUG_RIM_INTENSITY: 0.5,
  SPIKE_BUG_SPIKE: new BABYLON.Color3(1.5, 0.07, 0.05),
  /** Needles during berserk: hotter red-orange so they never sink into a red wall. */
  SPIKE_BUG_SPIKE_BERSERK: new BABYLON.Color3(2.3, 0.14, 0.05),
  SPIKE_BUG_EYE: new BABYLON.Color3(1.0, 0.58, 0.05),
  /**
   * Live hazards draw in their own rendering group (depth cleared before it), so a web
   * splat or burst in group 0 can never cover them. The larva (group 2) stays on top.
   */
  HAZARD_RENDER_GROUP: 1
} as const;

/** Rig handles for the health-bug systems (rotor spin, spike visibility, armed dressing). */
export interface HealthBugVisualRig {
  rotor: BABYLON.TransformNode;
  /** Thorns + warning ring; HealthBugSystem disables it once the thorns are disarmed. */
  spikes: BABYLON.TransformNode | null;
  sac: BABYLON.Mesh;
  plus: BABYLON.Mesh;
  glow: BABYLON.Mesh;
  warnRing: BABYLON.Mesh | null;
  /** Per-bug phase offset so two armed bugs never pulse in lockstep. */
  pulsePhase: number;
}

export function getHealthBugVisualRig(
  node: BABYLON.Node | null | undefined
): HealthBugVisualRig | null {
  const meta = node?.metadata as { healthBugRig?: HealthBugVisualRig } | null | undefined;
  return meta?.healthBugRig ?? null;
}

interface FaunaSharedMaterials {
  hbNectar: BABYLON.PBRMaterial;
  hbSplit: BABYLON.PBRMaterial;
  hbShell: BABYLON.PBRMaterial;
  hbEye: BABYLON.StandardMaterial;
  hbMetal: BABYLON.PBRMaterial;
  hbBlur: BABYLON.StandardMaterial;
  hbGlow: BABYLON.StandardMaterial;
  hbSpike: BABYLON.PBRMaterial;
  hbPlus: BABYLON.PBRMaterial;
  hbPlusArmed: BABYLON.PBRMaterial;
  hbGlowArmed: BABYLON.StandardMaterial;
  hbWarnRing: BABYLON.StandardMaterial;
  wallPlate: BABYLON.PBRMaterial;
  wallRim: CharacterRimMaterialPlugin;
  wallSerration: BABYLON.PBRMaterial;
  wallGrip: BABYLON.StandardMaterial;
  hazardContour: BABYLON.StandardMaterial;
  spikeBugCarapace: BABYLON.PBRMaterial;
  spikeBugRim: CharacterRimMaterialPlugin;
  spikeBugEye: BABYLON.StandardMaterial;
  spikeBugSpike: BABYLON.PBRMaterial;
}

/** Shared fauna materials the dressing system drives (berserk heat, armed health bugs). */
export type FaunaDressingHandles = Readonly<FaunaSharedMaterials>;

/** Per-scene fauna materials (created on first use, shared by every bug). */
export function getFaunaDressingHandles(scene: BABYLON.Scene): FaunaDressingHandles {
  return getFaunaMaterials(scene);
}

/**
 * Fauna is rebuilt on every spawn (pooled roots are disposed and re-created), so
 * materials are shared per scene instead of being re-allocated (and leaked) per bug.
 */
const faunaMaterialCache = new WeakMap<BABYLON.Scene, FaunaSharedMaterials>();

function emissivePBR(name: string, scene: BABYLON.Scene, emissive: BABYLON.Color3): BABYLON.PBRMaterial {
  const mat = new BABYLON.PBRMaterial(name, scene);
  mat.albedoColor = new BABYLON.Color3(0.0, 0.0, 0.0);
  mat.emissiveColor = emissive.clone();
  mat.metallic = 0.0;
  mat.roughness = 1.0;
  return mat;
}

function unlitStandard(name: string, scene: BABYLON.Scene, emissive: BABYLON.Color3): BABYLON.StandardMaterial {
  const mat = new BABYLON.StandardMaterial(name, scene);
  mat.disableLighting = true;
  mat.diffuseColor.set(0, 0, 0);
  mat.specularColor.set(0, 0, 0);
  mat.emissiveColor = emissive.clone();
  return mat;
}

function getFaunaMaterials(scene: BABYLON.Scene): FaunaSharedMaterials {
  const cached = faunaMaterialCache.get(scene);
  if (cached) return cached;

  const hbNectar = new BABYLON.PBRMaterial("health_bug_nectar_mat", scene);
  hbNectar.albedoColor = FAUNA_VISUAL.HEALTH_NECTAR_ALBEDO.clone();
  hbNectar.emissiveColor = FAUNA_VISUAL.HEALTH_NECTAR_EMISSIVE.clone();
  hbNectar.metallic = 0.0;
  hbNectar.roughness = 0.3;
  hbNectar.clearCoat.isEnabled = true;
  hbNectar.clearCoat.intensity = 0.8;
  hbNectar.clearCoat.roughness = 0.08;

  const res = 128;
  const splitTex = new BABYLON.DynamicTexture("health_bug_split_tex", res, scene, true);
  const ctx = splitTex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = "rgb(242, 38, 26)";
  ctx.fillRect(0, 0, res, res / 2);
  ctx.fillStyle = "rgb(186, 222, 66)";
  ctx.fillRect(0, res / 2, res, res / 2);
  splitTex.update();

  const hbSplit = new BABYLON.PBRMaterial("health_bug_split_mat", scene);
  hbSplit.albedoTexture = splitTex;
  hbSplit.emissiveTexture = splitTex;
  hbSplit.emissiveColor = new BABYLON.Color3(0.6, 0.6, 0.6);
  hbSplit.metallic = 0.0;
  hbSplit.roughness = 0.35;

  const hbShell = new BABYLON.PBRMaterial("health_bug_shell_mat", scene);
  hbShell.albedoColor = FAUNA_VISUAL.HEALTH_SHELL.clone();
  hbShell.metallic = 0.35;
  hbShell.roughness = 0.28;
  hbShell.clearCoat.isEnabled = true;
  hbShell.clearCoat.intensity = 0.8;
  hbShell.clearCoat.roughness = 0.08;

  const hbEye = unlitStandard("health_bug_eye_mat", scene, new BABYLON.Color3(1.0, 0.96, 0.78));

  const hbMetal = new BABYLON.PBRMaterial("health_bug_metal_mat", scene);
  hbMetal.metallic = 0.85;
  hbMetal.roughness = 0.28;
  hbMetal.albedoColor = new BABYLON.Color3(0.5, 0.48, 0.4);

  const hbBlur = unlitStandard("health_bug_rotor_blur_mat", scene, new BABYLON.Color3(0.78, 0.82, 0.6));
  hbBlur.alpha = 0.18;
  hbBlur.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
  hbBlur.backFaceCulling = false;

  const hbGlow = createCharacterGlowMaterial(
    "health_bug_glow_mat",
    scene,
    getCharacterSoftGlowTexture(scene),
    FAUNA_VISUAL.HEALTH_GLOW,
    FAUNA_VISUAL.HEALTH_GLOW_ALPHA
  );

  const hbSpike = emissivePBR("health_bug_spike_mat", scene, FAUNA_VISUAL.HEALTH_SPIKE);
  const hbPlus = emissivePBR("health_bug_plus_mat", scene, FAUNA_VISUAL.HEALTH_PLUS);
  const hbPlusArmed = emissivePBR("health_bug_plus_armed_mat", scene, FAUNA_VISUAL.HEALTH_PLUS_ARMED);
  const hbGlowArmed = createCharacterGlowMaterial(
    "health_bug_glow_armed_mat",
    scene,
    getCharacterSoftGlowTexture(scene),
    FAUNA_VISUAL.HEALTH_ARMED_GLOW,
    FAUNA_VISUAL.HEALTH_ARMED_GLOW_ALPHA
  );
  const hbWarnRing = createCharacterGlowMaterial(
    "health_bug_warn_ring_mat",
    scene,
    getCharacterHaloRingTexture(scene),
    FAUNA_VISUAL.HEALTH_WARN_RING,
    0.5
  );

  // Wall bug armour: near-black neutral plates (low metallic, so berserk-red light can't
  // turn them brown) with a crisp pale bone-amber fresnel rim on every plate edge.
  const wallPlate = new BABYLON.PBRMaterial("wall_bug_plate_mat", scene);
  wallPlate.albedoColor = FAUNA_VISUAL.WALL_BUG_PLATE.clone();
  wallPlate.metallic = 0.25;
  wallPlate.roughness = 0.36;
  wallPlate.clearCoat.isEnabled = true;
  wallPlate.clearCoat.intensity = 0.45;
  wallPlate.clearCoat.roughness = 0.16;
  wallPlate.environmentIntensity = 0.35;
  wallPlate.emissiveColor = new BABYLON.Color3(0.012, 0.008, 0.006);
  const wallRim = new CharacterRimMaterialPlugin(wallPlate, {
    rimColor: FAUNA_VISUAL.WALL_BUG_RIM,
    rimIntensity: FAUNA_VISUAL.WALL_BUG_RIM_INTENSITY,
    rimPower: 3.2,
    keyColor: new BABYLON.Color3(1.0, 0.9, 0.78),
    keyIntensity: 0.16,
    keyGlossPower: 30.0,
    keyWrap: 0.12
  });
  const wallSerration = emissivePBR("wall_bug_serration_mat", scene, FAUNA_VISUAL.WALL_BUG_SERRATION);
  const wallGrip = unlitStandard("wall_bug_grip_mat", scene, FAUNA_VISUAL.WALL_BUG_GRIP);

  // Hazard contour: unlit inverted-hull line just outside the silhouette (front faces culled).
  const hazardContour = unlitStandard("fauna_hazard_contour_mat", scene, FAUNA_VISUAL.HAZARD_CONTOUR);
  hazardContour.backFaceCulling = true;
  hazardContour.cullBackFaces = false;
  hazardContour.fogEnabled = false;

  // Spike bug: glossy black with a cold steel-violet rim (no warm tones on the body), so the
  // hot-red needles are the only colour on it.
  const spikeBugCarapace = new BABYLON.PBRMaterial("spike_bug_carapace_mat", scene);
  spikeBugCarapace.metallic = 0.9;
  spikeBugCarapace.roughness = 0.16;
  spikeBugCarapace.albedoColor = FAUNA_VISUAL.SPIKE_BUG_CARAPACE.clone();
  const spikeBugRim = new CharacterRimMaterialPlugin(spikeBugCarapace, {
    rimColor: FAUNA_VISUAL.SPIKE_BUG_RIM,
    rimIntensity: FAUNA_VISUAL.SPIKE_BUG_RIM_INTENSITY,
    rimPower: 2.8,
    keyColor: new BABYLON.Color3(0.82, 0.84, 1.0),
    keyIntensity: 0.22,
    keyGlossPower: 40.0,
    keyWrap: 0.12
  });

  const spikeBugEye = unlitStandard("spike_bug_eye_mat", scene, FAUNA_VISUAL.SPIKE_BUG_EYE);
  const spikeBugSpike = emissivePBR("spike_bug_spike_mat", scene, FAUNA_VISUAL.SPIKE_BUG_SPIKE);

  const set: FaunaSharedMaterials = {
    hbNectar,
    hbSplit,
    hbShell,
    hbEye,
    hbMetal,
    hbBlur,
    hbGlow,
    hbSpike,
    hbPlus,
    hbPlusArmed,
    hbGlowArmed,
    hbWarnRing,
    wallPlate,
    wallRim,
    wallSerration,
    wallGrip,
    hazardContour,
    spikeBugCarapace,
    spikeBugRim,
    spikeBugEye,
    spikeBugSpike
  };
  faunaMaterialCache.set(scene, set);
  return set;
}

function mergeFaunaParts(parts: BABYLON.Mesh[], name: string): BABYLON.Mesh {
  const merged = BABYLON.Mesh.MergeMeshes(parts, true, true);
  if (merged) {
    merged.name = name;
    return merged;
  }
  for (let i = 1; i < parts.length; i++) parts[i].parent = parts[0];
  return parts[0];
}

/** Rotation about Z that turns a Y-up primitive to point along (dx, dy). */
function aimZ(dx: number, dy: number): number {
  return Math.atan2(-dx, dy);
}

/** A tapered spike/tooth from (x, y, z) along (dx, dy), `flat` squashes it into a blade. */
function buildSpike(
  name: string,
  scene: BABYLON.Scene,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  length: number,
  base: number,
  tessellation: number,
  flat: number
): BABYLON.Mesh {
  const spike = BABYLON.MeshBuilder.CreateCylinder(
    name,
    { height: length, diameterTop: 0.0, diameterBottom: base, tessellation },
    scene
  );
  spike.scaling.z = flat;
  spike.rotation.z = aimZ(dx, dy);
  spike.position.set(x + dx * length * 0.5, y + dy * length * 0.5, z);
  return spike;
}

function setRenderGroup(root: BABYLON.TransformNode, group: number): void {
  const meshes = root.getChildMeshes(false);
  for (let i = 0; i < meshes.length; i++) meshes[i].renderingGroupId = group;
}

/**
 * Inverted-hull contour: a copy of `source` pushed out along its normals and drawn with
 * front faces culled, so only a crisp line beyond the silhouette shows. One draw call.
 */
function buildContourHull(
  source: BABYLON.Mesh,
  name: string,
  width: number,
  material: BABYLON.Material
): BABYLON.Mesh | null {
  const positions = source.getVerticesData(BABYLON.VertexBuffer.PositionKind);
  const normals = source.getVerticesData(BABYLON.VertexBuffer.NormalKind);
  const indices = source.getIndices();
  if (!positions || !normals || !indices) return null;
  const pushed = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i++) pushed[i] = positions[i] + normals[i] * width;
  const hull = new BABYLON.Mesh(name, source.getScene());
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
  hull.parent = source.parent;
  return hull;
}

/** Unit direction (bug-local XY) a spiked health-bug variant points its thorns toward. */
function spikedDirection(variant: HealthBugVariant): { x: number; y: number } {
  if (variant === "SPIKED_TOP") return { x: 0, y: 1 };
  if (variant === "SPIKED_BOTTOM") return { x: 0, y: -1 };
  if (variant === "SPIKED_LEFT") return { x: -1, y: 0 };
  if (variant === "SPIKED_RIGHT") return { x: 1, y: 0 };
  return { x: 0, y: 0 };
}

/** Wall bug armour plates, head (cephalon) first: the bug crawls DOWN the wall. */
interface IsopodPlate {
  y: number;
  hw: number;
  hh: number;
}

const WALL_BUG_PLATES: readonly IsopodPlate[] = [
  { y: -3.12, hw: 0.5, hh: 0.4 },
  { y: -2.58, hw: 0.7, hh: 0.4 },
  { y: -1.98, hw: 0.8, hh: 0.41 },
  { y: -1.36, hw: 0.86, hh: 0.41 },
  { y: -0.73, hw: 0.88, hh: 0.41 },
  { y: -0.1, hw: 0.87, hh: 0.41 },
  { y: 0.52, hw: 0.83, hh: 0.41 },
  { y: 1.13, hw: 0.76, hh: 0.4 },
  { y: 1.72, hw: 0.66, hh: 0.39 },
  { y: 2.28, hw: 0.54, hh: 0.37 },
  { y: 2.86, hw: 0.42, hh: 0.46 }
];
const WALL_BUG_PLATE_DEPTH = 0.5;
const WALL_BUG_PLATE_STEP_Z = 0.022;

/** Spike bug body segments, tail first: the bug walks UP the wall, head on top. */
const SPIKE_BUG_SEGMENTS: readonly IsopodPlate[] = [
  { y: -2.08, hw: 0.27, hh: 0.6 },
  { y: -1.12, hw: 0.36, hh: 0.68 },
  { y: -0.1, hw: 0.39, hh: 0.64 },
  { y: 0.86, hw: 0.31, hh: 0.48 },
  { y: 1.62, hw: 0.25, hh: 0.34 }
];

function spikeBugHalfWidthAt(y: number): number {
  let best = 0.12;
  for (let i = 0; i < SPIKE_BUG_SEGMENTS.length; i++) {
    const seg = SPIKE_BUG_SEGMENTS[i];
    const v = (y - seg.y) / seg.hh;
    if (v <= -1 || v >= 1) continue;
    const w = seg.hw * Math.sqrt(1 - v * v);
    if (w > best) best = w;
  }
  return best;
}

export class FaunaVisualFactory {
  /**
   * Health bug: a plump rotor-carried nectar firefly. Warm green-gold glowing sac with a
   * glowing PLUS glyph (outlined so it reads as an icon), dark head, rotor with a blur disc.
   * Visual span ~1.6 units: about the larva's size, never bigger. The gameplay sticky
   * surface (4x4) is untouched.
   */
  public static buildHealthBug(
    id: number,
    scene: BABYLON.Scene,
    variant: HealthBugVariant
  ): BABYLON.TransformNode {
    const mats = getFaunaMaterials(scene);
    const root = new BABYLON.TransformNode(`health_bug_root_${id}`, scene);
    const body = new BABYLON.TransformNode(`health_bug_visual_${id}`, scene);
    body.parent = root;
    body.scaling.setAll(FAUNA_VISUAL.HEALTH_BUG_SCALE);

    const sacY = -0.16;
    const sacRZ = 0.47;
    const spiked = variant !== "NORMAL";
    const spikeDir = spikedDirection(variant);
    // Spiked variants keep their PLUS on the safe half of the sac.
    const plusX = -spikeDir.x * FAUNA_VISUAL.HEALTH_PLUS_SAFE_SHIFT;
    const plusY = sacY - 0.02 - spikeDir.y * FAUNA_VISUAL.HEALTH_PLUS_SAFE_SHIFT;

    const glow = BABYLON.MeshBuilder.CreatePlane(`health_bug_glow_${id}`, { size: 2.5 }, scene);
    // Mid-plane: the body occludes the centre, so only a soft warm fringe shows.
    glow.position.set(0, -0.08, 0.12);
    glow.material = spiked ? mats.hbGlowArmed : mats.hbGlow;
    glow.isPickable = false;
    glow.parent = body;

    const abdomen = BABYLON.MeshBuilder.CreateSphere(
      `health_bug_core_${id}`,
      { diameterX: 1.06, diameterY: 1.16, diameterZ: sacRZ * 2, segments: 16 },
      scene
    );
    abdomen.position.set(0, sacY, 0);
    abdomen.parent = body;

    if (!spiked) {
      abdomen.material = mats.hbNectar;
    } else {
      // Split sac: the red half faces the thorns, the green half is the safe side.
      abdomen.material = mats.hbSplit;
      if (variant === "SPIKED_TOP") {
        abdomen.rotationQuaternion = BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Z, Math.PI);
      } else if (variant === "SPIKED_BOTTOM") {
        abdomen.rotationQuaternion = BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Z, 0);
      } else if (variant === "SPIKED_LEFT") {
        abdomen.rotationQuaternion = BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Z, -Math.PI / 2);
      } else if (variant === "SPIKED_RIGHT") {
        abdomen.rotationQuaternion = BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Z, Math.PI / 2);
      }
    }

    // Dark head, two thin sac bands and the PLUS glyph's dark border share one material.
    const shellParts: BABYLON.Mesh[] = [];
    for (let b = 0; b < 2; b++) {
      const band = BABYLON.MeshBuilder.CreateTorus(
        `health_bug_band_${id}_${b}`,
        { diameter: b === 0 ? 0.98 : 0.74, thickness: 0.05, tessellation: 16 },
        scene
      );
      band.position.set(0, sacY + 0.36 - b * 0.74, 0);
      band.scaling.z = 0.9;
      shellParts.push(band);
    }
    const head = BABYLON.MeshBuilder.CreateSphere(
      `health_bug_head_${id}`,
      { diameterX: 0.6, diameterY: 0.48, diameterZ: 0.56, segments: 12 },
      scene
    );
    head.position.set(0, 0.48, 0);
    shellParts.push(head);
    const plusZ = -sacRZ - 0.012;
    const borderH = BABYLON.MeshBuilder.CreateBox(
      `health_bug_plus_border_h_${id}`,
      { width: 0.66, height: 0.28, depth: 0.05 },
      scene
    );
    borderH.position.set(plusX, plusY, plusZ + 0.012);
    const borderV = BABYLON.MeshBuilder.CreateBox(
      `health_bug_plus_border_v_${id}`,
      { width: 0.28, height: 0.66, depth: 0.05 },
      scene
    );
    borderV.position.set(plusX, plusY, plusZ + 0.012);
    shellParts.push(borderH, borderV);
    const shell = mergeFaunaParts(shellParts, `health_bug_shell_${id}`);
    shell.material = mats.hbShell;
    shell.parent = body;

    // The glowing PLUS: the pickup's icon (no hazard carries it). Dim while thorns are armed.
    const plusH = BABYLON.MeshBuilder.CreateBox(
      `health_bug_plus_h_${id}`,
      { width: 0.52, height: 0.15, depth: 0.05 },
      scene
    );
    plusH.position.set(plusX, plusY, plusZ - 0.012);
    const plusV = BABYLON.MeshBuilder.CreateBox(
      `health_bug_plus_v_${id}`,
      { width: 0.15, height: 0.52, depth: 0.05 },
      scene
    );
    plusV.position.set(plusX, plusY, plusZ - 0.012);
    const plus = mergeFaunaParts([plusH, plusV], `health_bug_plus_${id}`);
    plus.material = spiked ? mats.hbPlusArmed : mats.hbPlus;
    plus.isPickable = false;
    plus.parent = body;

    const eyeParts: BABYLON.Mesh[] = [];
    for (let side = -1; side <= 1; side += 2) {
      const eye = BABYLON.MeshBuilder.CreateSphere(
        `health_bug_eye_${id}_${side < 0 ? "l" : "r"}`,
        { diameter: 0.13, segments: 6 },
        scene
      );
      eye.position.set(side * 0.14, 0.5, -0.24);
      eyeParts.push(eye);
    }
    const eyes = mergeFaunaParts(eyeParts, `health_bug_eyes_${id}`);
    eyes.material = mats.hbEye;
    eyes.parent = body;

    // Rotor: tilted mount (so the blade disc reads from the side-on camera), spinning hub.
    const mount = new BABYLON.TransformNode(`health_bug_rotor_mount_${id}`, scene);
    mount.parent = body;
    mount.position.set(0, 0.78, 0);
    mount.rotation.x = -0.5;

    const rotorRoot = new BABYLON.TransformNode(`health_bug_rotors_${id}`, scene);
    rotorRoot.parent = mount;

    const stem = BABYLON.MeshBuilder.CreateCylinder(
      `rotor_stem_${id}`,
      { height: 0.24, diameter: 0.07, tessellation: 6 },
      scene
    );
    stem.position.set(0, -0.1, 0);
    const blade1 = BABYLON.MeshBuilder.CreateBox(
      `blade1_${id}`,
      { width: 1.4, height: 0.03, depth: 0.14 },
      scene
    );
    const blade2 = BABYLON.MeshBuilder.CreateBox(
      `blade2_${id}`,
      { width: 0.14, height: 0.03, depth: 1.4 },
      scene
    );
    const rotorMesh = mergeFaunaParts([stem, blade1, blade2], `health_bug_rotor_${id}`);
    rotorMesh.material = mats.hbMetal;
    rotorMesh.parent = rotorRoot;

    const blur = BABYLON.MeshBuilder.CreateDisc(
      `rotor_blur_${id}`,
      { radius: 0.72, tessellation: 20 },
      scene
    );
    blur.rotation.x = Math.PI / 2;
    blur.position.set(0, 0.01, 0);
    blur.material = mats.hbBlur;
    blur.isPickable = false;
    blur.parent = rotorRoot;

    // ── Armed thorns: a fan of long hot-red thorns (alternating long/short ranks, the
    // spike bug's urchin language) radiating from the spiked side, plus a pulsing red
    // warning ring. Both live in `spikes`, which vanishes once the thorns are disarmed. ──
    let spikeContainer: BABYLON.TransformNode | null = null;
    let warnRing: BABYLON.Mesh | null = null;
    if (spiked) {
      spikeContainer = new BABYLON.TransformNode(`spikes_container_${id}`, scene);
      spikeContainer.parent = body;
      spikeContainer.position.set(0, sacY, 0);

      const count = FAUNA_VISUAL.HEALTH_THORN_COUNT;
      const spread = FAUNA_VISUAL.HEALTH_THORN_SPREAD;
      const baseAng = Math.atan2(spikeDir.y, spikeDir.x);
      const thorns: BABYLON.Mesh[] = [];
      for (let k = 0; k < count; k++) {
        const t = count > 1 ? k / (count - 1) : 0.5;
        const ang = baseAng - spread + 2 * spread * t;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const long = k % 2 === 0;
        const len = long ? FAUNA_VISUAL.HEALTH_THORN_LONG : FAUNA_VISUAL.HEALTH_THORN_SHORT;
        // Rooted just inside the sac's ellipse so every thorn grows out of the body.
        const rootR = 0.4;
        thorns.push(
          buildSpike(
            `health_bug_thorn_${id}_${k}`,
            scene,
            dx * rootR,
            dy * rootR * 1.08,
            -0.04,
            dx,
            dy,
            len,
            long ? 0.26 : 0.2,
            6,
            0.75
          )
        );
      }
      const thornMesh = mergeFaunaParts(thorns, `health_bug_thorns_${id}`);
      thornMesh.material = mats.hbSpike;
      thornMesh.isPickable = false;
      thornMesh.parent = spikeContainer;

      warnRing = BABYLON.MeshBuilder.CreatePlane(`health_bug_warn_ring_${id}`, { size: 2.7 }, scene);
      // Shifted toward the thorns and set behind the body (z > 0) so the sac occludes its
      // inner edge: a hot red arc that frames the dangerous side.
      warnRing.position.set(spikeDir.x * 0.3, spikeDir.y * 0.3, 0.16);
      warnRing.material = mats.hbWarnRing;
      warnRing.isPickable = false;
      warnRing.parent = spikeContainer;
    }

    const rig: HealthBugVisualRig = {
      rotor: rotorRoot,
      spikes: spikeContainer,
      sac: abdomen,
      plus,
      glow,
      warnRing,
      pulsePhase: (id * 2.399) % (Math.PI * 2)
    };
    root.metadata = { healthBugRig: rig };

    return root;
  }

  /**
   * Wall bug: a broad, flat, armoured isopod hugging the wall (head down: it crawls down).
   * Eleven shingled dark-umber plates with an ember rim give a scalloped, segmented oval; the
   * open edge carries a saw-row of ember-orange serrations (`left_spikes`/`right_spikes`),
   * the safe edge a row of dull rounded grip knobs (`left_safety`/`right_safety`).
   * Node names and leg rigs are what WallBugSystem / LegJointAnimationSystem drive.
   */
  public static buildWallBug(
    id: number,
    scene: BABYLON.Scene,
    bugMaterial: BABYLON.Material,
    eyeMaterial: BABYLON.Material
  ): BABYLON.TransformNode {
    const shared = getFaunaMaterials(scene);
    const bugRoot = new BABYLON.TransformNode(`wall_bug_root_${id}`, scene);
    const plates = WALL_BUG_PLATES;

    // ── Shingled armour (head plate nearest the camera, each later plate tucked under) ──
    const plateMeshes: BABYLON.Mesh[] = [];
    for (let i = 0; i < plates.length; i++) {
      const p = plates[i];
      const plate = BABYLON.MeshBuilder.CreateSphere(
        `wall_bug_plate_${id}_${i}`,
        { diameterX: p.hw * 2, diameterY: p.hh * 2, diameterZ: WALL_BUG_PLATE_DEPTH, segments: 12 },
        scene
      );
      plate.position.set(0, p.y, i * WALL_BUG_PLATE_STEP_Z);
      plateMeshes.push(plate);
    }
    const shell = mergeFaunaParts(plateMeshes, `wall_bug_shell_${id}`);
    shell.material = shared.wallPlate;
    shell.parent = bugRoot;
    // Pale contour line around the whole armour: the bug's outline reads on any wall
    // palette (dark teal or berserk red) by value alone.
    buildContourHull(
      shell,
      `wall_bug_contour_${id}`,
      FAUNA_VISUAL.WALL_BUG_CONTOUR_WIDTH,
      shared.hazardContour
    );

    // ── Antennae (head, bottom) + uropod tail prongs (top) ──
    const feelers: BABYLON.Mesh[] = [];
    for (let side = -1; side <= 1; side += 2) {
      feelers.push(
        BABYLON.MeshBuilder.CreateTube(
          `wall_bug_antenna_${id}_${side}`,
          {
            path: [
              new BABYLON.Vector3(side * 0.22, -3.4, -0.12),
              new BABYLON.Vector3(side * 0.42, -3.78, -0.1),
              new BABYLON.Vector3(side * 0.74, -4.0, -0.06),
              new BABYLON.Vector3(side * 1.02, -4.06, 0.0)
            ],
            radius: 0.04,
            tessellation: 5,
            cap: BABYLON.Mesh.CAP_END
          },
          scene
        )
      );
      feelers.push(
        BABYLON.MeshBuilder.CreateTube(
          `wall_bug_uropod_${id}_${side}`,
          {
            path: [
              new BABYLON.Vector3(side * 0.24, 3.2, 0.1),
              new BABYLON.Vector3(side * 0.36, 3.55, 0.08),
              new BABYLON.Vector3(side * 0.5, 3.82, 0.06)
            ],
            radius: 0.06,
            tessellation: 5,
            cap: BABYLON.Mesh.CAP_END
          },
          scene
        )
      );
    }
    const feelerMesh = mergeFaunaParts(feelers, `wall_bug_feelers_${id}`);
    feelerMesh.material = bugMaterial;
    feelerMesh.parent = bugRoot;

    const eyeParts: BABYLON.Mesh[] = [];
    for (let side = -1; side <= 1; side += 2) {
      const eye = BABYLON.MeshBuilder.CreateSphere(
        `wall_bug_eye_${id}_${side}`,
        { diameterX: 0.16, diameterY: 0.12, diameterZ: 0.12, segments: 6 },
        scene
      );
      eye.position.set(side * 0.3, -3.2, -0.26);
      eyeParts.push(eye);
    }
    const eyes = mergeFaunaParts(eyeParts, `wall_bug_eyes_${id}`);
    eyes.material = eyeMaterial;
    eyes.parent = bugRoot;

    // ── Edges: serrations (danger) and grip knobs (safe), one node per side ──
    const buildEdge = (side: number, armed: boolean): BABYLON.TransformNode => {
      const node = new BABYLON.TransformNode(
        `${side < 0 ? "left" : "right"}_${armed ? "spikes" : "safety"}`,
        scene
      );
      node.parent = bugRoot;
      const parts: BABYLON.Mesh[] = [];
      for (let i = 1; i < plates.length; i++) {
        const p = plates[i];
        const z = i * WALL_BUG_PLATE_STEP_Z - 0.02;
        if (armed) {
          // Two teeth per plate, raked toward the tail: a saw blade, not a comb.
          for (let k = 0; k < 2; k++) {
            const v = k === 0 ? -0.42 : 0.3;
            const y = p.y + v * p.hh;
            const edge = p.hw * Math.sqrt(1 - v * v);
            const rake = 0.42;
            const len = k === 0 ? 0.56 : 0.44;
            parts.push(
              buildSpike(
                `wall_bug_tooth_${id}_${side}_${i}_${k}`,
                scene,
                side * (edge - 0.08),
                y,
                z,
                side * Math.cos(rake),
                Math.sin(rake),
                len,
                0.32,
                4,
                0.4
              )
            );
          }
        } else {
          const knob = BABYLON.MeshBuilder.CreateSphere(
            `wall_bug_grip_${id}_${side}_${i}`,
            { diameterX: 0.22, diameterY: 0.26, diameterZ: 0.16, segments: 6 },
            scene
          );
          knob.position.set(side * (p.hw - 0.02), p.y, z);
          parts.push(knob);
        }
      }
      const edgeMesh = mergeFaunaParts(parts, `wall_bug_${armed ? "serrations" : "grips"}_${id}_${side}`);
      edgeMesh.material = armed ? shared.wallSerration : shared.wallGrip;
      edgeMesh.isPickable = false;
      edgeMesh.parent = node;
      return node;
    };
    buildEdge(-1, true);
    buildEdge(1, true);
    buildEdge(-1, false);
    buildEdge(1, false);

    // ── Legs: short isopod legs tucked under the shell (LegJointAnimationSystem rig) ──
    const legCount = 6;
    for (let leg = 0; leg < legCount; leg++) {
      const legY = -2.3 + leg * 0.88;
      for (let side = -1; side <= 1; side += 2) {
        const tag = side < 0 ? "left" : "right";
        const joint = new BABYLON.TransformNode(`leg_joint_${tag}_${id}_${leg}`, scene);
        joint.position.set(side * 0.45, legY, 0.16);
        joint.parent = bugRoot;

        const coxa = BABYLON.MeshBuilder.CreateCylinder(
          `coxa${side < 0 ? "L" : "R"}_${id}_${leg}`,
          { height: 0.7, diameterTop: 0.11, diameterBottom: 0.08, tessellation: 6 },
          scene
        );
        coxa.position.set(side * 0.35, 0, 0);
        coxa.rotation.z = -side * (Math.PI / 2);
        coxa.material = bugMaterial;
        coxa.parent = joint;

        const tibiaJoint = new BABYLON.TransformNode(`tibia_joint_${tag}_${id}_${leg}`, scene);
        tibiaJoint.position.set(side * 0.7, 0, 0);
        tibiaJoint.rotation.z = -side * (Math.PI / 4);
        tibiaJoint.parent = joint;

        const tibia = BABYLON.MeshBuilder.CreateCylinder(
          `tibia${side < 0 ? "L" : "R"}_${id}_${leg}`,
          { height: 0.5, diameterTop: 0.08, diameterBottom: 0.04, tessellation: 6 },
          scene
        );
        tibia.position.set(0, -0.25, 0);
        tibia.material = bugMaterial;
        tibia.parent = tibiaJoint;
      }
    }

    setRenderGroup(bugRoot, FAUNA_VISUAL.HAZARD_RENDER_GROUP);
    return bugRoot;
  }

  /**
   * Spike bug: a tall, narrow, glossy-black walker (head up: it walks up the wall) with an
   * urchin fan of long hot-red needles radiating from its open side and a red horn crown.
   * `spikes` holds every needle (hidden when disarmed); `leg_joint_*` swing in SpikeBugSystem.
   */
  public static buildSpikeBug(
    id: number,
    scene: BABYLON.Scene,
    spikedSide: "LEFT" | "RIGHT"
  ): BABYLON.TransformNode {
    const bugRoot = new BABYLON.TransformNode(`spike_bug_root_${id}`, scene);
    const shared = getFaunaMaterials(scene);
    const side = spikedSide === "RIGHT" ? 1 : -1;
    const legSide = -side;

    // ── Narrow segmented body (pale hazard contour around it) + long antennae ──
    const bodyParts: BABYLON.Mesh[] = [];
    for (let i = 0; i < SPIKE_BUG_SEGMENTS.length; i++) {
      const seg = SPIKE_BUG_SEGMENTS[i];
      const part = BABYLON.MeshBuilder.CreateSphere(
        `spike_bug_seg_${id}_${i}`,
        { diameterX: seg.hw * 2, diameterY: seg.hh * 2, diameterZ: seg.hw * 1.7, segments: 12 },
        scene
      );
      part.position.set(0, seg.y, -i * 0.015);
      bodyParts.push(part);
    }
    const body = mergeFaunaParts(bodyParts, `spike_bug_body_${id}`);
    body.material = shared.spikeBugCarapace;
    body.parent = bugRoot;
    buildContourHull(
      body,
      `spike_bug_contour_${id}`,
      FAUNA_VISUAL.SPIKE_BUG_CONTOUR_WIDTH,
      shared.hazardContour
    );

    const antennaParts: BABYLON.Mesh[] = [];
    for (let s = -1; s <= 1; s += 2) {
      antennaParts.push(
        BABYLON.MeshBuilder.CreateTube(
          `spike_bug_antenna_${id}_${s}`,
          {
            path: [
              new BABYLON.Vector3(s * 0.08, 1.9, -0.14),
              new BABYLON.Vector3(s * 0.2, 2.35, -0.12),
              new BABYLON.Vector3(s * 0.4, 2.78, -0.08),
              new BABYLON.Vector3(s * 0.68, 3.04, 0.0)
            ],
            radius: 0.032,
            tessellation: 5,
            cap: BABYLON.Mesh.CAP_END
          },
          scene
        )
      );
    }
    const antennae = mergeFaunaParts(antennaParts, `spike_bug_antennae_${id}`);
    antennae.material = shared.spikeBugCarapace;
    antennae.parent = bugRoot;

    const eyeParts: BABYLON.Mesh[] = [];
    for (let s = -1; s <= 1; s += 2) {
      const eye = BABYLON.MeshBuilder.CreateSphere(
        `spike_bug_eye_${id}_${s}`,
        { diameter: 0.13, segments: 6 },
        scene
      );
      eye.position.set(s * 0.13, 1.72, -0.22);
      eyeParts.push(eye);
    }
    const eyes = mergeFaunaParts(eyeParts, `spike_bug_eyes_${id}`);
    eyes.material = shared.spikeBugEye;
    eyes.parent = bugRoot;

    // ── Urchin fan: needles radiate from the open side, down-out at the tail, up-out at
    // the head, alternating long/short ranks, plus a horn crown on the head ──
    const spikeContainer = new BABYLON.TransformNode("spikes", scene);
    spikeContainer.parent = bugRoot;
    const needles: BABYLON.Mesh[] = [];
    const fanCount = 11;
    for (let k = 0; k < fanCount; k++) {
      const t = k / (fanCount - 1);
      const y = -2.35 + t * 3.7;
      const ang = -0.95 + t * 1.85;
      const long = k % 2 === 0;
      const len = (long ? 0.92 : 0.58) + 0.4 * Math.sin(Math.PI * t);
      const edge = spikeBugHalfWidthAt(y);
      needles.push(
        buildSpike(
          `spike_${id}_${k}`,
          scene,
          side * edge * 0.6,
          y,
          -0.04,
          side * Math.cos(ang),
          Math.sin(ang),
          len,
          long ? 0.24 : 0.17,
          6,
          0.7
        )
      );
    }
    const crown: readonly [number, number][] = [
      [0.32, 0.98],
      [0.85, 0.7],
      [-0.12, 0.62]
    ];
    for (let c = 0; c < crown.length; c++) {
      const a = crown[c][0];
      needles.push(
        buildSpike(
          `head_spike_${id}_${c}`,
          scene,
          side * 0.06,
          1.84,
          -0.06,
          side * Math.sin(a),
          Math.cos(a),
          crown[c][1],
          c === 0 ? 0.26 : 0.18,
          6,
          0.7
        )
      );
    }
    const spikeMesh = mergeFaunaParts(needles, `spike_bug_needles_${id}`);
    spikeMesh.material = shared.spikeBugSpike;
    spikeMesh.isPickable = false;
    spikeMesh.parent = spikeContainer;

    // ── Long spindly walker legs on the wall side (knee high, claw on the wall) ──
    const legYs = [1.02, 0.4, -0.3, -1.05];
    for (let leg = 0; leg < legYs.length; leg++) {
      const joint = new BABYLON.TransformNode(`leg_joint_${id}_${leg}`, scene);
      joint.position.set(legSide * 0.26, legYs[leg], 0.1);
      joint.parent = bugRoot;

      const femurDx = legSide * 0.82;
      const femurDy = 0.57;
      const femurLen = 0.82;
      const coxa = BABYLON.MeshBuilder.CreateCylinder(
        `coxa_${id}_${leg}`,
        { height: femurLen, diameterTop: 0.06, diameterBottom: 0.1, tessellation: 6 },
        scene
      );
      coxa.rotation.z = aimZ(femurDx, femurDy);
      coxa.position.set(femurDx * femurLen * 0.5, femurDy * femurLen * 0.5, 0);
      coxa.material = shared.spikeBugCarapace;
      coxa.parent = joint;

      const tibiaJoint = new BABYLON.TransformNode(`tibia_joint_${id}_${leg}`, scene);
      tibiaJoint.position.set(femurDx * femurLen, femurDy * femurLen, 0);
      tibiaJoint.parent = joint;

      const tibDx = legSide * 0.42;
      const tibDy = -0.91;
      const tibLen = 0.9;
      const tibia = BABYLON.MeshBuilder.CreateCylinder(
        `tibia_${id}_${leg}`,
        { height: tibLen, diameterTop: 0.065, diameterBottom: 0.025, tessellation: 6 },
        scene
      );
      tibia.rotation.z = aimZ(tibDx, tibDy);
      tibia.position.set(tibDx * tibLen * 0.5, tibDy * tibLen * 0.5, 0);
      tibia.material = shared.spikeBugCarapace;
      tibia.parent = tibiaJoint;
    }

    setRenderGroup(bugRoot, FAUNA_VISUAL.HAZARD_RENDER_GROUP);
    return bugRoot;
  }
}
