import * as BABYLON from "@babylonjs/core";
import { createCharacterGlowMaterial, getCharacterSoftGlowTexture } from "./CharacterGlowTextures";

type HealthBugVariant = "NORMAL" | "SPIKED_TOP" | "SPIKED_RIGHT" | "SPIKED_BOTTOM" | "SPIKED_LEFT";

/** Fauna colour language (visual only). GREEN = pickup, RED/ORANGE = danger. */
export const FAUNA_VISUAL = {
  HEALTH_GREEN_ALBEDO: new BABYLON.Color3(0.22, 0.74, 0.32),
  /** Softer than the hero: pickups glow, they never out-shine the larva. */
  HEALTH_GREEN_EMISSIVE: new BABYLON.Color3(0.11, 0.4, 0.16),
  HEALTH_GLOW: new BABYLON.Color3(0.3, 0.92, 0.4),
  HEALTH_GLOW_ALPHA: 0.13,
  /** Visual scale of the whole health bug (gameplay sticky surface untouched). */
  HEALTH_BUG_SCALE: 0.7,
  HEALTH_SHELL: new BABYLON.Color3(0.05, 0.09, 0.07),
  HEALTH_SPIKE: new BABYLON.Color3(1.0, 0.16, 0.1),
  WALL_BUG_BAND: new BABYLON.Color3(0.78, 0.27, 0.04),
  WALL_BUG_GRIP: new BABYLON.Color3(0.62, 0.38, 0.1),
  WALL_BUG_SPIKE: new BABYLON.Color3(1.15, 0.16, 0.08),
  SPIKE_BUG_EYE: new BABYLON.Color3(1.0, 0.58, 0.05)
} as const;

/** Rig handles for the health-bug systems (rotor spin, spike visibility). */
export interface HealthBugVisualRig {
  rotor: BABYLON.TransformNode;
  spikes: BABYLON.TransformNode | null;
}

export function getHealthBugVisualRig(
  node: BABYLON.Node | null | undefined
): HealthBugVisualRig | null {
  const meta = node?.metadata as { healthBugRig?: HealthBugVisualRig } | null | undefined;
  return meta?.healthBugRig ?? null;
}

interface FaunaSharedMaterials {
  hbGreen: BABYLON.PBRMaterial;
  hbSplit: BABYLON.PBRMaterial;
  hbShell: BABYLON.PBRMaterial;
  hbEye: BABYLON.StandardMaterial;
  hbMetal: BABYLON.PBRMaterial;
  hbBlur: BABYLON.StandardMaterial;
  hbGlow: BABYLON.StandardMaterial;
  hbSpike: BABYLON.PBRMaterial;
  wallBand: BABYLON.PBRMaterial;
  wallGrip: BABYLON.PBRMaterial;
  wallSpike: BABYLON.PBRMaterial;
  spikeBugCarapace: BABYLON.PBRMaterial;
  spikeBugEye: BABYLON.StandardMaterial;
  spikeBugStripe: BABYLON.PBRMaterial;
  spikeBugSpike: BABYLON.PBRMaterial;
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

function getFaunaMaterials(scene: BABYLON.Scene): FaunaSharedMaterials {
  const cached = faunaMaterialCache.get(scene);
  if (cached) return cached;

  const hbGreen = new BABYLON.PBRMaterial("health_bug_green_mat", scene);
  hbGreen.albedoColor = FAUNA_VISUAL.HEALTH_GREEN_ALBEDO.clone();
  hbGreen.emissiveColor = FAUNA_VISUAL.HEALTH_GREEN_EMISSIVE.clone();
  hbGreen.metallic = 0.0;
  hbGreen.roughness = 0.32;
  hbGreen.clearCoat.isEnabled = true;
  hbGreen.clearCoat.intensity = 0.7;
  hbGreen.clearCoat.roughness = 0.1;

  const res = 128;
  const splitTex = new BABYLON.DynamicTexture("health_bug_split_tex", res, scene, true);
  const ctx = splitTex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = "rgb(242, 38, 26)";
  ctx.fillRect(0, 0, res, res / 2);
  ctx.fillStyle = "rgb(56, 199, 82)";
  ctx.fillRect(0, res / 2, res, res / 2);
  splitTex.update();

  const hbSplit = new BABYLON.PBRMaterial("health_bug_split_mat", scene);
  hbSplit.albedoTexture = splitTex;
  hbSplit.emissiveTexture = splitTex;
  hbSplit.emissiveColor = new BABYLON.Color3(0.62, 0.62, 0.62);
  hbSplit.metallic = 0.0;
  hbSplit.roughness = 0.35;

  const hbShell = new BABYLON.PBRMaterial("health_bug_shell_mat", scene);
  hbShell.albedoColor = FAUNA_VISUAL.HEALTH_SHELL.clone();
  hbShell.metallic = 0.35;
  hbShell.roughness = 0.28;
  hbShell.clearCoat.isEnabled = true;
  hbShell.clearCoat.intensity = 0.8;
  hbShell.clearCoat.roughness = 0.08;

  const hbEye = new BABYLON.StandardMaterial("health_bug_eye_mat", scene);
  hbEye.disableLighting = true;
  hbEye.diffuseColor.set(0, 0, 0);
  hbEye.specularColor.set(0, 0, 0);
  hbEye.emissiveColor = new BABYLON.Color3(0.86, 1.0, 0.88);

  const hbMetal = new BABYLON.PBRMaterial("health_bug_metal_mat", scene);
  hbMetal.metallic = 0.85;
  hbMetal.roughness = 0.28;
  hbMetal.albedoColor = new BABYLON.Color3(0.42, 0.46, 0.5);

  const hbBlur = new BABYLON.StandardMaterial("health_bug_rotor_blur_mat", scene);
  hbBlur.disableLighting = true;
  hbBlur.diffuseColor.set(0, 0, 0);
  hbBlur.specularColor.set(0, 0, 0);
  hbBlur.emissiveColor = new BABYLON.Color3(0.62, 0.72, 0.68);
  hbBlur.alpha = 0.16;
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
  const wallBand = emissivePBR("wall_bug_band_mat", scene, FAUNA_VISUAL.WALL_BUG_BAND);
  const wallGrip = emissivePBR("wall_bug_grip_mat", scene, FAUNA_VISUAL.WALL_BUG_GRIP);
  const wallSpike = emissivePBR("wall_bug_spike_mat", scene, FAUNA_VISUAL.WALL_BUG_SPIKE);

  const spikeBugCarapace = new BABYLON.PBRMaterial("spike_bug_carapace_mat", scene);
  spikeBugCarapace.metallic = 0.95;
  spikeBugCarapace.roughness = 0.15;
  spikeBugCarapace.albedoColor = new BABYLON.Color3(0.05, 0.05, 0.07);

  const spikeBugEye = new BABYLON.StandardMaterial("spike_bug_eye_mat", scene);
  spikeBugEye.emissiveColor = FAUNA_VISUAL.SPIKE_BUG_EYE.clone();
  spikeBugEye.disableLighting = true;

  const spikeBugStripe = emissivePBR("spike_bug_stripe_mat", scene, new BABYLON.Color3(0.95, 0.12, 0.12));
  const spikeBugSpike = emissivePBR("spike_bug_spike_mat", scene, new BABYLON.Color3(0.95, 0.05, 0.05));

  const set: FaunaSharedMaterials = {
    hbGreen,
    hbSplit,
    hbShell,
    hbEye,
    hbMetal,
    hbBlur,
    hbGlow,
    hbSpike,
    wallBand,
    wallGrip,
    wallSpike,
    spikeBugCarapace,
    spikeBugEye,
    spikeBugStripe,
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

export class FaunaVisualFactory {
  /**
   * Health bug: a small rotor-carried firefly (glowing green abdomen, dark head, eyes,
   * tilted rotor with a blur disc). Visual span ~1.1 units (HEALTH_BUG_SCALE), clearly
   * smaller than the hero larva; the gameplay sticky surface (4x4) is untouched.
   */
  public static buildHealthBug(
    id: number,
    scene: BABYLON.Scene,
    variant: HealthBugVariant
  ): BABYLON.TransformNode {
    const mats = getFaunaMaterials(scene);
    const root = new BABYLON.TransformNode(`health_bug_root_${id}`, scene);
    // Visual-only shrink: pickups read clearly smaller than the hero larva.
    const body = new BABYLON.TransformNode(`health_bug_visual_${id}`, scene);
    body.parent = root;
    body.scaling.setAll(FAUNA_VISUAL.HEALTH_BUG_SCALE);

    const glow = BABYLON.MeshBuilder.CreatePlane(`health_bug_glow_${id}`, { size: 2.3 }, scene);
    // Mid-plane: the body occludes the centre, so only a soft fringe shows.
    glow.position.set(0, 0.05, 0.1);
    glow.material = mats.hbGlow;
    glow.isPickable = false;
    glow.parent = body;

    const abdomen = BABYLON.MeshBuilder.CreateSphere(
      `health_bug_core_${id}`,
      { diameterX: 0.98, diameterY: 1.1, diameterZ: 0.92, segments: 14 },
      scene
    );
    abdomen.position.set(0, -0.14, 0);
    abdomen.parent = body;

    if (variant === "NORMAL") {
      abdomen.material = mats.hbGreen;
    } else {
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

    // Dark head + abdomen bands share one material: merged into a single draw call.
    const shellParts: BABYLON.Mesh[] = [];
    for (let b = 0; b < 2; b++) {
      const band = BABYLON.MeshBuilder.CreateTorus(
        `health_bug_band_${id}_${b}`,
        { diameter: b === 0 ? 0.94 : 0.8, thickness: 0.07, tessellation: 16 },
        scene
      );
      band.position.set(0, -0.08 - b * 0.3, 0);
      band.scaling.z = 0.94;
      shellParts.push(band);
    }
    const head = BABYLON.MeshBuilder.CreateSphere(
      `health_bug_head_${id}`,
      { diameterX: 0.62, diameterY: 0.5, diameterZ: 0.58, segments: 12 },
      scene
    );
    head.position.set(0, 0.46, 0);
    shellParts.push(head);
    const shell = mergeFaunaParts(shellParts, `health_bug_shell_${id}`);
    shell.material = mats.hbShell;
    shell.parent = body;

    const eyeParts: BABYLON.Mesh[] = [];
    for (let side = -1; side <= 1; side += 2) {
      const eye = BABYLON.MeshBuilder.CreateSphere(
        `health_bug_eye_${id}_${side < 0 ? "l" : "r"}`,
        { diameter: 0.14, segments: 6 },
        scene
      );
      eye.position.set(side * 0.14, 0.47, -0.25);
      eyeParts.push(eye);
    }
    const eyes = mergeFaunaParts(eyeParts, `health_bug_eyes_${id}`);
    eyes.material = mats.hbEye;
    eyes.parent = body;

    // Rotor: tilted mount (so the blade disc reads from the side-on camera), spinning hub.
    const mount = new BABYLON.TransformNode(`health_bug_rotor_mount_${id}`, scene);
    mount.parent = body;
    mount.position.set(0, 0.76, 0);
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
      { width: 1.5, height: 0.03, depth: 0.15 },
      scene
    );
    const blade2 = BABYLON.MeshBuilder.CreateBox(
      `blade2_${id}`,
      { width: 0.15, height: 0.03, depth: 1.5 },
      scene
    );
    const rotorMesh = mergeFaunaParts([stem, blade1, blade2], `health_bug_rotor_${id}`);
    rotorMesh.material = mats.hbMetal;
    rotorMesh.parent = rotorRoot;

    const blur = BABYLON.MeshBuilder.CreateDisc(
      `rotor_blur_${id}`,
      { radius: 0.76, tessellation: 20 },
      scene
    );
    blur.rotation.x = Math.PI / 2;
    blur.position.set(0, 0.01, 0);
    blur.material = mats.hbBlur;
    blur.isPickable = false;
    blur.parent = rotorRoot;

    let spikeContainer: BABYLON.TransformNode | null = null;
    if (variant !== "NORMAL") {
      spikeContainer = new BABYLON.TransformNode(`spikes_container_${id}`, scene);
      spikeContainer.parent = body;
      spikeContainer.position.set(0, -0.1, 0);

      const spikeCount = 7;
      const baseDist = 0.6;
      for (let s = 0; s < spikeCount; s++) {
        const theta = -Math.PI / 2 + (s / (spikeCount - 1)) * Math.PI;

        const spike = BABYLON.MeshBuilder.CreateCylinder(
          `spike_${id}_${s}`,
          { height: 0.58, diameterTop: 0.0, diameterBottom: 0.22, tessellation: 6 },
          scene
        );
        spike.material = mats.hbSpike;
        spike.parent = spikeContainer;

        if (variant === "SPIKED_TOP") {
          spike.position.set(Math.sin(theta) * baseDist, Math.cos(theta) * baseDist, 0);
          spike.rotation.z = -theta;
        } else if (variant === "SPIKED_BOTTOM") {
          spike.position.set(Math.sin(theta) * baseDist, -Math.cos(theta) * baseDist, 0);
          spike.rotation.z = Math.PI + theta;
        } else if (variant === "SPIKED_LEFT") {
          spike.position.set(-Math.cos(theta) * baseDist, Math.sin(theta) * baseDist, 0);
          spike.rotation.z = Math.PI / 2 - theta;
        } else if (variant === "SPIKED_RIGHT") {
          spike.position.set(Math.cos(theta) * baseDist, Math.sin(theta) * baseDist, 0);
          spike.rotation.z = -Math.PI / 2 + theta;
        }
      }
    }

    const rig: HealthBugVisualRig = { rotor: rotorRoot, spikes: spikeContainer };
    root.metadata = { healthBugRig: rig };

    return root;
  }

  public static buildWallBug(
    id: number,
    scene: BABYLON.Scene,
    bugMaterial: BABYLON.Material,
    eyeMaterial: BABYLON.Material
  ): BABYLON.TransformNode {
    const bugRoot = new BABYLON.TransformNode(`wall_bug_root_${id}`, scene);

    const capsule = BABYLON.MeshBuilder.CreateCapsule(
      `wall_bug_capsule_${id}`,
      { height: 7.2, radius: 0.58, subdivisions: 2 },
      scene
    );
    capsule.material = bugMaterial;
    capsule.parent = bugRoot;

    // Danger language: ember segment bands, amber grip ladder on the stickable side,
    // hot red spikes. (Cyan is reserved for wall decor.)
    const shared = getFaunaMaterials(scene);
    const stripeMat = shared.wallBand;
    const gripMat = shared.wallGrip;

    for (let i = 0; i < 5; i++) {
      const ring = BABYLON.MeshBuilder.CreateTorus(
        `ring_${id}_${i}`,
        { diameter: 1.22, thickness: 0.11, tessellation: 10 },
        scene
      );
      ring.position.y = -2.6 + i * 1.3;
      ring.rotation.x = Math.PI / 2;
      ring.material = stripeMat;
      ring.parent = bugRoot;
    }

    const eyeL = BABYLON.MeshBuilder.CreateSphere(`eyeL_${id}`, { diameter: 0.18 }, scene);
    eyeL.position.set(-0.25, -3.1, -0.42);
    eyeL.material = eyeMaterial;
    eyeL.parent = bugRoot;

    const eyeR = BABYLON.MeshBuilder.CreateSphere(`eyeR_${id}`, { diameter: 0.18 }, scene);
    eyeR.position.set(0.25, -3.1, -0.42);
    eyeR.material = eyeMaterial;
    eyeR.parent = bugRoot;

    const spikeMat = shared.wallSpike;

    const leftSpikes = new BABYLON.TransformNode("left_spikes", scene);
    leftSpikes.parent = bugRoot;

    const rightSpikes = new BABYLON.TransformNode("right_spikes", scene);
    rightSpikes.parent = bugRoot;

    for (let s = 0; s < 11; s++) {
      const spikeY = -3.0 + s * 0.6;

      const spikeL = BABYLON.MeshBuilder.CreateCylinder(
        `spikeL_${id}_${s}`,
        {
          height: 1.1,
          diameterTop: 0.0,
          diameterBottom: 0.38,
          tessellation: 6
        },
        scene
      );
      spikeL.position.set(-0.95, spikeY, 0);
      spikeL.rotation.z = Math.PI / 2;
      spikeL.material = spikeMat;
      spikeL.parent = leftSpikes;

      const spikeR = BABYLON.MeshBuilder.CreateCylinder(
        `spikeR_${id}_${s}`,
        {
          height: 1.1,
          diameterTop: 0.0,
          diameterBottom: 0.38,
          tessellation: 6
        },
        scene
      );
      spikeR.position.set(0.95, spikeY, 0);
      spikeR.rotation.z = -Math.PI / 2;
      spikeR.material = spikeMat;
      spikeR.parent = rightSpikes;
    }

    const leftSafety = new BABYLON.TransformNode("left_safety", scene);
    leftSafety.parent = bugRoot;

    const rightSafety = new BABYLON.TransformNode("right_safety", scene);
    rightSafety.parent = bugRoot;

    const stripL = BABYLON.MeshBuilder.CreateBox(
      `stripL_${id}`,
      {
        width: 0.12,
        height: 6.2,
        depth: 0.3
      },
      scene
    );
    stripL.position.set(-0.59, 0, 0);
    stripL.material = gripMat;
    stripL.parent = leftSafety;

    // Add horizontal lines to left safety side
    for (let h = 0; h < 6; h++) {
      const hLineL = BABYLON.MeshBuilder.CreateBox(
        `hLineL_${id}_${h}`,
        {
          width: 0.35,
          height: 0.06,
          depth: 0.32
        },
        scene
      );
      hLineL.position.set(-0.59, -2.5 + h * 1.0, 0);
      hLineL.material = gripMat;
      hLineL.parent = leftSafety;
    }

    const stripR = BABYLON.MeshBuilder.CreateBox(
      `stripR_${id}`,
      {
        width: 0.12,
        height: 6.2,
        depth: 0.3
      },
      scene
    );
    stripR.position.set(0.59, 0, 0);
    stripR.material = gripMat;
    stripR.parent = rightSafety;

    // Add horizontal lines to right safety side
    for (let h = 0; h < 6; h++) {
      const hLineR = BABYLON.MeshBuilder.CreateBox(
        `hLineR_${id}_${h}`,
        {
          width: 0.35,
          height: 0.06,
          depth: 0.32
        },
        scene
      );
      hLineR.position.set(0.59, -2.5 + h * 1.0, 0);
      hLineR.material = gripMat;
      hLineR.parent = rightSafety;
    }

    for (let leg = 0; leg < 4; leg++) {
      const legY = -2.0 + leg * 1.35;

      const jointL = new BABYLON.TransformNode(`leg_joint_left_${id}_${leg}`, scene);
      jointL.position.set(-0.45, legY, 0);
      jointL.parent = bugRoot;

      const coxaL = BABYLON.MeshBuilder.CreateCylinder(
        `coxaL_${id}_${leg}`,
        { height: 0.7, diameterTop: 0.11, diameterBottom: 0.08, tessellation: 6 },
        scene
      );
      coxaL.position.set(-0.35, 0, 0);
      coxaL.rotation.z = Math.PI / 2;
      coxaL.material = bugMaterial;
      coxaL.parent = jointL;

      const tibiaJointL = new BABYLON.TransformNode(`tibia_joint_left_${id}_${leg}`, scene);
      tibiaJointL.position.set(-0.7, 0, 0);
      tibiaJointL.rotation.z = Math.PI / 4;
      tibiaJointL.parent = jointL;

      const tibiaL = BABYLON.MeshBuilder.CreateCylinder(
        `tibiaL_${id}_${leg}`,
        { height: 0.6, diameterTop: 0.08, diameterBottom: 0.05, tessellation: 6 },
        scene
      );
      tibiaL.position.set(0, -0.3, 0);
      tibiaL.material = bugMaterial;
      tibiaL.parent = tibiaJointL;

      const footL = BABYLON.MeshBuilder.CreateSphere(
        `footL_${id}_${leg}`,
        { diameterX: 0.14, diameterY: 0.18, diameterZ: 0.14 },
        scene
      );
      footL.position.set(0, -0.6, 0);
      footL.material = eyeMaterial;
      footL.parent = tibiaJointL;

      const jointR = new BABYLON.TransformNode(`leg_joint_right_${id}_${leg}`, scene);
      jointR.position.set(0.45, legY, 0);
      jointR.parent = bugRoot;

      const coxaR = BABYLON.MeshBuilder.CreateCylinder(
        `coxaR_${id}_${leg}`,
        { height: 0.7, diameterTop: 0.11, diameterBottom: 0.08, tessellation: 6 },
        scene
      );
      coxaR.position.set(0.35, 0, 0);
      coxaR.rotation.z = -Math.PI / 2;
      coxaR.material = bugMaterial;
      coxaR.parent = jointR;

      const tibiaJointR = new BABYLON.TransformNode(`tibia_joint_right_${id}_${leg}`, scene);
      tibiaJointR.position.set(0.7, 0, 0);
      tibiaJointR.rotation.z = -Math.PI / 4;
      tibiaJointR.parent = jointR;

      const tibiaR = BABYLON.MeshBuilder.CreateCylinder(
        `tibiaR_${id}_${leg}`,
        { height: 0.6, diameterTop: 0.08, diameterBottom: 0.05, tessellation: 6 },
        scene
      );
      tibiaR.position.set(0, -0.3, 0);
      tibiaR.material = bugMaterial;
      tibiaR.parent = tibiaJointR;

      const footR = BABYLON.MeshBuilder.CreateSphere(
        `footR_${id}_${leg}`,
        { diameterX: 0.14, diameterY: 0.18, diameterZ: 0.14 },
        scene
      );
      footR.position.set(0, -0.6, 0);
      footR.material = eyeMaterial;
      footR.parent = tibiaJointR;
    }

    return bugRoot;
  }

  public static buildSpikeBug(
    id: number,
    scene: BABYLON.Scene,
    spikedSide: "LEFT" | "RIGHT"
  ): BABYLON.TransformNode {
    const bugRoot = new BABYLON.TransformNode(`spike_bug_root_${id}`, scene);

    // Shared per scene: spike bugs are rebuilt on every spawn. Eyes are amber, not
    // green, so green stays reserved for health pickups.
    const shared = getFaunaMaterials(scene);
    const carapaceMat = shared.spikeBugCarapace;
    const eyeMat = shared.spikeBugEye;
    const stripeMat = shared.spikeBugStripe;

    const bodyHeight = 5.5;
    const bodyRadius = 0.52;
    const capsule = BABYLON.MeshBuilder.CreateCapsule(
      `spike_bug_capsule_${id}`,
      { height: bodyHeight, radius: bodyRadius, subdivisions: 2 },
      scene
    );
    capsule.material = carapaceMat;
    capsule.parent = bugRoot;

    for (let i = 0; i < 4; i++) {
      const ring = BABYLON.MeshBuilder.CreateTorus(
        `ring_${id}_${i}`,
        { diameter: bodyRadius * 2 + 0.1, thickness: 0.1, tessellation: 10 },
        scene
      );
      ring.position.y = -1.8 + i * 1.2;
      ring.rotation.x = Math.PI / 2;
      ring.material = stripeMat;
      ring.parent = bugRoot;
    }

    const eyeL = BABYLON.MeshBuilder.CreateSphere(`eyeL_${id}`, { diameter: 0.18 }, scene);
    eyeL.position.set(-0.25, 2.3, -0.38);
    eyeL.material = eyeMat;
    eyeL.parent = bugRoot;

    const eyeR = BABYLON.MeshBuilder.CreateSphere(`eyeR_${id}`, { diameter: 0.18 }, scene);
    eyeR.position.set(0.25, 2.3, -0.38);
    eyeR.material = eyeMat;
    eyeR.parent = bugRoot;

    const spikeContainer = new BABYLON.TransformNode("spikes", scene);
    spikeContainer.parent = bugRoot;

    const spikeCount = 8;
    const spikeSpacing = bodyHeight / spikeCount;
    const spikeMat = shared.spikeBugSpike;

    for (let s = 0; s < spikeCount; s++) {
      const spikeY = -2.0 + s * spikeSpacing * 0.85;
      const spike = BABYLON.MeshBuilder.CreateCylinder(
        `spike_${id}_${s}`,
        {
          height: 1.2,
          diameterTop: 0.0,
          diameterBottom: 0.35,
          tessellation: 6
        },
        scene
      );
      spike.material = spikeMat;
      spike.parent = spikeContainer;

      if (spikedSide === "RIGHT") {
        spike.position.set(0.85, spikeY, 0);
        spike.rotation.z = -Math.PI / 2;
      } else {
        spike.position.set(-0.85, spikeY, 0);
        spike.rotation.z = Math.PI / 2;
      }
    }

    const headSpike = BABYLON.MeshBuilder.CreateCylinder(
      `head_spike_${id}`,
      {
        height: 1.3,
        diameterTop: 0.0,
        diameterBottom: 0.48,
        tessellation: 6
      },
      scene
    );
    headSpike.material = spikeMat;
    headSpike.position.set(0, 2.75, 0);
    headSpike.parent = spikeContainer;

    const legSideSign = spikedSide === "RIGHT" ? -1 : 1;

    for (let leg = 0; leg < 4; leg++) {
      const legY = -1.6 + leg * 1.1;

      const joint = new BABYLON.TransformNode(`leg_joint_${id}_${leg}`, scene);
      joint.position.set(legSideSign * 0.45, legY, 0);
      joint.parent = bugRoot;

      const coxa = BABYLON.MeshBuilder.CreateCylinder(
        `coxa_${id}_${leg}`,
        { height: 0.65, diameterTop: 0.1, diameterBottom: 0.08, tessellation: 6 },
        scene
      );
      coxa.position.set(legSideSign * 0.3, 0, 0);
      coxa.rotation.z = (legSideSign * Math.PI) / 2;
      coxa.material = carapaceMat;
      coxa.parent = joint;

      const tibiaJoint = new BABYLON.TransformNode(`tibia_joint_${id}_${leg}`, scene);
      tibiaJoint.position.set(legSideSign * 0.6, 0, 0);
      tibiaJoint.rotation.z = (legSideSign * Math.PI) / 4;
      tibiaJoint.parent = joint;

      const tibia = BABYLON.MeshBuilder.CreateCylinder(
        `tibia_${id}_${leg}`,
        { height: 0.55, diameterTop: 0.08, diameterBottom: 0.05, tessellation: 6 },
        scene
      );
      tibia.position.set(0, -0.25, 0);
      tibia.material = carapaceMat;
      tibia.parent = tibiaJoint;

      const foot = BABYLON.MeshBuilder.CreateSphere(
        `foot_${id}_${leg}`,
        { diameterX: 0.12, diameterY: 0.16, diameterZ: 0.12 },
        scene
      );
      foot.position.set(0, -0.5, 0);
      foot.material = eyeMat;
      foot.parent = tibiaJoint;
    }

    return bugRoot;
  }

}
