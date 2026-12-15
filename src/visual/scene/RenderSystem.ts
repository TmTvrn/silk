import { ISystem } from "../../contracts/ISystem";
import { SystemPhase, InitPhase } from "../../contracts/SystemPhase";
import { ArenaGeometry } from "../mesh/ArenaGeometry";
import { POST_PROCESSING_PRESETS } from "../../core/engine/ArenaConfig";
import { VisualRegistry } from "./VisualRegistry";
import { IEventBroker } from "../../contracts/ICore";
import { GameEvent } from "../../core/events/GameEvents";
import { SubscriptionTracker } from "../../core/utils/EngineUtils";
import { ProceduralTextureGenerator } from "./ProceduralTextureGenerator";
import { createProceduralEnvironment } from "./ProceduralEnvironment";
import { isQaMode } from "../../core/qa/qaMode";
import { ArenaAtmosphere } from "../mesh/ArenaAtmosphere";
import * as BABYLON from "@babylonjs/core";

/**
 * Chromatic aberration is a small, radial accent centred on the contact point
 * (the Weaver for fling hits, the larva for hits it takes): a steep radial
 * falloff keeps everything near the contact crisp, and the far frame edges
 * shift by ~1-2 px at most. Hit feel comes from the flash and particles, not
 * from RGB doubling.
 */
const ABERRATION = {
  WEAVER_HIT: 7.0,
  PLAYER_HIT: 9.0,
  LAUNCH_PER_POWER: 4.0,
  /** Lethal-hit cap (coordinator patch): the death cinematic never smears. */
  DEATH_CAP: 12.0,
  DECAY_PER_SEC: 45.0,
  RADIAL_INTENSITY: 2.4
} as const;

type AberrationFocus = "weaver" | "player";

export class RenderSystem implements ISystem {
  readonly phase = SystemPhase.PostRender;
  readonly initPhase = InitPhase.UI; // Deferred compile pass after all assets are fully spawned
  private engine: BABYLON.Engine | null = null;
  private scene: BABYLON.Scene | null = null;
  private canvas: HTMLCanvasElement;
  private pipeline: BABYLON.DefaultRenderingPipeline | null = null;
  private _tracker = new SubscriptionTracker();
  /** 1 at the Weaver's death flash, released to 0 over the slow-mo (sim time). */
  private climaxBloomDuck = 0;
  /** When false, render() skips the GPU draw (used by deterministic QA stepping). */
  public drawEnabled = true;
  private aberrationFocus: AberrationFocus = "weaver";
  private readonly focusWorld = new BABYLON.Vector3();
  private readonly focusScreen = new BABYLON.Vector3();
  private readonly focusViewport = new BABYLON.Viewport(0, 0, 1, 1);

  constructor(
    canvas: HTMLCanvasElement,
    private visualRegistry: VisualRegistry,
    private broker: IEventBroker
  ) {
    this.canvas = canvas;
    this.engine = new BABYLON.Engine(this.canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true
    });
    this.scene = new BABYLON.Scene(this.engine);
    this.scene.clearColor = new BABYLON.Color4(0.015, 0.005, 0.025, 1.0);

    // Bind early so getScene() is alive right from InitPhase.Bootstrap
    this.visualRegistry.setSceneAndShadows(this.scene, null);
  }

  public async init(): Promise<void> {
    this.broker.publish(GameEvent.GAME_BOOT_PROGRESS, {
      status: "Loading environment textures and lights..."
    });

    const engineAny = this.engine as unknown as { _gl: WebGLRenderingContext | null };
    const gl = engineAny ? engineAny._gl : null;
    if (gl) {
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      if (debugInfo) {
        const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) as string | null;
        if (renderer && (renderer.toLowerCase().includes("llvmpipe") || renderer.toLowerCase().includes("swiftshader"))) {
          console.warn("Software rendering detected:", renderer);
          this.broker.publish(GameEvent.GAME_BOOT_PROGRESS, {
            status: "PERFORMANCE ALERT: This game is running with slow CPU rendering (no GPU acceleration) and will experience severe lag. To fix this, enable 'Hardware Acceleration' in your browser settings, or try switching to another browser (like Chrome) or a different device."
          });
          if (!isQaMode()) {
            await new Promise<void>((resolve) => setTimeout(resolve, 6000));
          }
        }
      }
    }

    const preset = POST_PROCESSING_PRESETS;

    const camera = new BABYLON.FreeCamera(
      "renderCamera",
      new BABYLON.Vector3(
        preset.CAMERA.DEFAULT_POS.x,
        preset.CAMERA.DEFAULT_POS.y,
        preset.CAMERA.DEFAULT_POS.z
      ),
      this.scene!
    );
    camera.setTarget(
      new BABYLON.Vector3(
        preset.CAMERA.DEFAULT_TARGET.x,
        preset.CAMERA.DEFAULT_TARGET.y,
        preset.CAMERA.DEFAULT_TARGET.z
      )
    );
    camera.fovMode = BABYLON.Camera.FOVMODE_HORIZONTAL_FIXED;

    // Procedural, self-contained IBL: no network fetch, renders identically offline.
    // Characters are glossy, so this map provides their key reflection and the
    // cool rim on silhouette edges (see ProceduralEnvironment).
    this.scene!.environmentTexture = createProceduralEnvironment(this.scene!);
    this.scene!.environmentIntensity = preset.RENDERER.ENVIRONMENT_INTENSITY;

    // Direct lights live in LightingSystem: it initialises first, so its four
    // lights own the 4 per-material light slots. Extra lights here would never
    // reach any material, and a shadow map nothing samples is wasted GPU time.

    const pipeline = new BABYLON.DefaultRenderingPipeline("defaultPipeline", true, this.scene!, [
      camera
    ]);
    pipeline.samples = preset.RENDERER.SAMPLES;
    pipeline.fxaaEnabled = true;
    pipeline.bloomEnabled = true;
    pipeline.bloomThreshold = preset.RENDERER.BLOOM_THRESHOLD;
    pipeline.bloomWeight = preset.RENDERER.BLOOM_WEIGHT;
    pipeline.bloomKernel = preset.RENDERER.BLOOM_KERNEL;
    pipeline.bloomScale = preset.RENDERER.BLOOM_SCALE;

    pipeline.imageProcessingEnabled = true;
    pipeline.imageProcessing.vignetteEnabled = true;
    pipeline.imageProcessing.vignetteWeight = preset.RENDERER.VIGNETTE_WEIGHT;
    pipeline.imageProcessing.vignetteColor = new BABYLON.Color4(0.03, 0.0, 0.07, 1);
    pipeline.imageProcessing.exposure = preset.RENDERER.EXPOSURE;
    pipeline.imageProcessing.contrast = preset.RENDERER.CONTRAST;

    pipeline.imageProcessing.toneMappingEnabled = true;
    pipeline.imageProcessing.toneMappingType =
      BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;

    pipeline.chromaticAberrationEnabled = true;
    pipeline.chromaticAberration.aberrationAmount = 0.0;
    pipeline.chromaticAberration.radialIntensity = ABERRATION.RADIAL_INTENSITY;
    // (0, 0) = radial separation around centerPosition (Babylon's default is a
    // fixed diagonal, which doubles every edge in the frame).
    pipeline.chromaticAberration.direction.set(0, 0);
    pipeline.chromaticAberration.centerPosition.set(0.5, 0.5);
    this.pipeline = pipeline;

    this.visualRegistry.setSceneAndShadows(this.scene!, null);

    this.broker.publish(GameEvent.GAME_BOOT_PROGRESS, {
      status: "Building 3D arena geometry..."
    });

    const arenaGeo = new ArenaGeometry(this.scene!);
    await arenaGeo.generateElevatorShaft();

    this.broker.publish(GameEvent.GAME_BOOT_PROGRESS, {
      status: "Compiling shaders (this may take a moment)..."
    });

    const compilePromises: Promise<void>[] = [];
    this.scene!.materials.forEach((material) => {
      const activeMeshes = this.scene!.meshes.filter((m) => m.material === material);
      activeMeshes.forEach((mesh) => {
        if (typeof material.forceCompilationAsync === "function") {
          const compilePromise = material.forceCompilationAsync(mesh);
          const compileWithTimeout = Promise.race([
            compilePromise,
            new Promise<void>((resolve) => setTimeout(resolve, 4000))
          ]);
          compilePromises.push(compileWithTimeout);
        }
      });
    });

    if (compilePromises.length > 0) {
      await Promise.all(compilePromises).catch((err) => {
        console.warn("RenderSystem: Pre-compilation error:", err);
      });
    }

    await Promise.race([
      this.scene!.whenReadyAsync(),
      new Promise<void>((_, reject) =>
        setTimeout(() => reject(new Error("Shader compilation ready timeout")), 15000)
      )
    ]).catch((err) => {
      console.warn("RenderSystem: Ready check timeout or error:", err);
    });

    if (this.engine && this.scene) {
      this.engine.beginFrame();
      this.scene!.render();
      this.engine.endFrame();
    }

    this._tracker.add(
      this.broker.subscribe(GameEvent.PLAYER_DAMAGED, (payload) => {
        if (payload && payload.amount > 0) this.kickAberration(ABERRATION.PLAYER_HIT, "player");
      })
    );
    this._tracker.add(
      this.broker.subscribe(GameEvent.WEAVER_DAMAGED, (payload) => {
        if (payload && payload.amount > 0) this.kickAberration(ABERRATION.WEAVER_HIT, "weaver");
      })
    );
    // The lethal hit's aberration would otherwise decay at slow-mo speed and smear the
    // broken larva through the whole death cinematic: cap it as the death begins.
    this._tracker.add(
      this.broker.subscribe(GameEvent.PLAYER_DIED, () => {
        if (this.pipeline) {
          this.pipeline.chromaticAberration.aberrationAmount = Math.min(
            this.pipeline.chromaticAberration.aberrationAmount,
            ABERRATION.DEATH_CAP
          );
        }
      })
    );
    this._tracker.add(
      this.broker.subscribe(GameEvent.PLAYER_STATE_CHANGE, (payload) => {
        if (
          payload.state === "LAUNCHING" &&
          payload.launchPower !== undefined &&
          payload.launchPower >= 0.72
        ) {
          this.kickAberration(ABERRATION.LAUNCH_PER_POWER * payload.launchPower, "player");
        }
      })
    );
    this._tracker.add(
      this.broker.subscribe(GameEvent.WEAVER_DIED, () => {
        this.climaxBloomDuck = 1.0;
        this.applyClimaxBloom();
      })
    );
    this._tracker.add(
      this.broker.subscribe(GameEvent.GAME_RESET, () => {
        if (this.pipeline) {
          this.pipeline.chromaticAberration.aberrationAmount = 0.0;
        }
        this.climaxBloomDuck = 0.0;
        this.applyClimaxBloom();
      })
    );

    window.addEventListener("resize", this.handleResize);

    // Force aspect ratio and scaling update immediately on system initialization
    this.handleResize();
  }

  /** Raises the aberration to `amount` (never lowers a stronger live kick) around `focus`. */
  private kickAberration(amount: number, focus: AberrationFocus): void {
    if (!this.pipeline) return;
    const ca = this.pipeline.chromaticAberration;
    if (amount >= ca.aberrationAmount) this.aberrationFocus = focus;
    ca.aberrationAmount = Math.max(ca.aberrationAmount, amount);
    this.updateAberrationCentre();
  }

  /** Centres the radial aberration on the contact point, in screen UV (y up). */
  private updateAberrationCentre(): void {
    if (!this.pipeline || !this.scene || !this.engine) return;
    const camera = this.scene.activeCamera;
    const atmosphere = ArenaAtmosphere.forScene(this.scene);
    if (!camera || !atmosphere) return;
    if (this.aberrationFocus === "player") {
      this.focusWorld.set(atmosphere.heroWorldX, atmosphere.heroWorldY, 0);
    } else {
      this.focusWorld.set(atmosphere.impactWorldX, atmosphere.impactWorldY, 0);
    }
    const w = this.engine.getRenderWidth();
    const h = this.engine.getRenderHeight();
    if (w <= 0 || h <= 0) return;
    camera.viewport.toGlobalToRef(w, h, this.focusViewport);
    BABYLON.Vector3.ProjectToRef(
      this.focusWorld,
      BABYLON.Matrix.IdentityReadOnly,
      this.scene.getTransformMatrix(),
      this.focusViewport,
      this.focusScreen
    );
    const cx = Math.min(1, Math.max(0, this.focusScreen.x / w));
    const cy = Math.min(1, Math.max(0, 1 - this.focusScreen.y / h));
    if (Number.isFinite(cx) && Number.isFinite(cy)) {
      this.pipeline.chromaticAberration.centerPosition.set(cx, cy);
    }
  }

  /** Bloom weight/threshold are plain uniforms: changing them never recompiles. */
  private applyClimaxBloom(): void {
    if (!this.pipeline) return;
    const r = POST_PROCESSING_PRESETS.RENDERER;
    const d = this.climaxBloomDuck;
    const k = d * d * (3 - 2 * d);
    this.pipeline.bloomWeight = r.BLOOM_WEIGHT * (1 - (1 - r.CLIMAX_BLOOM_WEIGHT_SCALE) * k);
    this.pipeline.bloomThreshold = r.BLOOM_THRESHOLD + r.CLIMAX_BLOOM_THRESHOLD_ADD * k;
  }

  public update(dt: number): void {
    if (this.climaxBloomDuck > 0) {
      this.climaxBloomDuck = Math.max(
        0,
        this.climaxBloomDuck - dt * POST_PROCESSING_PRESETS.RENDERER.CLIMAX_BLOOM_RELEASE_PER_SEC
      );
      this.applyClimaxBloom();
    }
    if (this.pipeline && this.pipeline.chromaticAberration.aberrationAmount > 0.0) {
      this.pipeline.chromaticAberration.aberrationAmount -= dt * ABERRATION.DECAY_PER_SEC;
      if (this.pipeline.chromaticAberration.aberrationAmount < 0.0) {
        this.pipeline.chromaticAberration.aberrationAmount = 0.0;
      } else {
        // The contact point moves (camera kick, larva flight): keep it centred.
        this.updateAberrationCentre();
      }
    }
  }

  public render(): void {
    if (this.drawEnabled && this.scene && this.engine) {
      this.engine.beginFrame();
      this.scene.render();
      this.engine.endFrame();
    }
  }

  private handleResize = () => {
    if (this.engine) this.engine.resize();
  };

  public dispose(): void {
    window.removeEventListener("resize", this.handleResize);
    this._tracker.clear();
    this.visualRegistry.clear();
    if (this.scene) {
      this.scene.dispose();
      this.scene = null;
    }
    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
    }
    ProceduralTextureGenerator.clearCache();
  }
}
