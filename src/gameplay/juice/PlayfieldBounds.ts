import * as BABYLON from "@babylonjs/core";
import { SystemContext } from "../../core/engine/SystemContext";
import { HealthComponent } from "../../core/ecs/Components";
import { POST_PROCESSING_PRESETS } from "../../core/engine/ArenaConfig";

/**
 * Screen-space play band shared by the hazard spawners and the camera.
 *
 * The HUD cabinet covers roughly the top and bottom 6% of the canvas, so anything a player
 * must read (hazards at spawn, hazards while they live, the boss) has to stay inside the
 * band between those bars. Computed from the live camera so it follows scroll, kick and FOV.
 */
export const HUD_BAR_FRACTION = 0.068;

export interface PlayBand {
  /** Camera centre height (world units, gameplay plane z = 0). */
  cameraY: number;
  /** Half the visible height of the gameplay plane (including the HUD-covered strips). */
  halfHeight: number;
  /** Highest / lowest world Y that is fully visible below / above the HUD bars. */
  top: number;
  bottom: number;
}

const FALLBACK_HALF_HEIGHT = 28.6;

export function createPlayBand(): PlayBand {
  return { cameraY: 0, halfHeight: FALLBACK_HALF_HEIGHT, top: 0, bottom: 0 };
}

/** Visible half-height of the z = 0 plane for the given camera (portrait or landscape). */
export function visibleHalfHeight(camera: BABYLON.Camera | null | undefined): number {
  if (!camera) return FALLBACK_HALF_HEIGHT;
  const dist = Math.abs(camera.position.z);
  const tanHalf = Math.tan(camera.fov * 0.5);
  let half = dist * tanHalf;
  if (camera.fovMode === BABYLON.Camera.FOVMODE_HORIZONTAL_FIXED) {
    const aspect = camera.getEngine().getAspectRatio(camera);
    if (aspect > 0.01) half /= aspect;
  }
  if (!Number.isFinite(half) || half <= 0) return FALLBACK_HALF_HEIGHT;
  return Math.max(10, Math.min(60, half));
}

/**
 * Sprites drawn behind the gameplay plane (z > 0) to backlight a silhouette must be pushed out
 * from the view axis to line up on screen with what they backlight. Returns the factor for
 * both the offset from the camera axis and the sprite size.
 */
export function parallaxFactor(camera: BABYLON.Camera | null | undefined, z: number): number {
  if (!camera) return 1;
  const d = -camera.position.z;
  return d > 1 ? (d + z) / d : 1;
}

export function computePlayBand(scene: BABYLON.Scene | null | undefined, out: PlayBand): PlayBand {
  const camera = scene ? scene.activeCamera : null;
  const cameraY = camera ? camera.position.y : POST_PROCESSING_PRESETS.CAMERA.DEFAULT_TARGET.y;
  const half = visibleHalfHeight(camera);
  const hud = half * 2 * HUD_BAR_FRACTION;
  out.cameraY = cameraY;
  out.halfHeight = half;
  out.top = cameraY + half - hud;
  out.bottom = cameraY - half + hud;
  return out;
}

/**
 * Hazard pressure 0..1: rises with landed hits, altitude and the berserk phase (Weaver HP
 * below 50%). Spawners scale density modestly with it; total load stays within ~1.3x.
 */
export function computeHazardPressure(context: SystemContext): number {
  const hits = context.runtime.weaverDamageCount;
  const fight = Math.min(1, hits / 4);
  const altitude = Math.min(1, Math.max(0, context.runtime.altitude) / 900);
  return Math.min(1, 0.45 * fight + 0.2 * altitude + (isWeaverBerserk(context) ? 0.35 : 0));
}

export function isWeaverBerserk(context: SystemContext): boolean {
  const health = context.stores.get<HealthComponent>("health").get(context.refs.weaver);
  return !!health && health.max > 0 && health.current > 0 && health.current < health.max * 0.5;
}
