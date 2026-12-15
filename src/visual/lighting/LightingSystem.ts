import { ColorCache, SubscriptionTracker } from "../../core/utils/EngineUtils";
import { ISystem } from "../../contracts/ISystem";
import { SystemPhase, InitPhase } from "../../contracts/SystemPhase";
import { GameEvent } from "../../core/events/GameEvents";
import { SystemContext } from "../../core/engine/SystemContext";
import { POST_PROCESSING_PRESETS } from "../../core/engine/ArenaConfig";
import { WeaverAIComponent } from "../../core/ecs/Components";
import { ArenaAtmosphere } from "../mesh/ArenaAtmosphere";
import * as BABYLON from "@babylonjs/core";

/**
 * Scene lighting + mood director.
 *
 * Babylon materials use at most 4 lights (scene creation order), and this
 * system initialises before RenderSystem, so the four lights created here are
 * THE lights every character sees:
 *   0 shaftKeyLight    ivory key from upper-front-left (form + highlights)
 *   1 shaftRimLight    cool cyan back light (top-edge rim on chitin / silk)
 *   2 weaverEmotionLight  follows the Weaver, carries its hue; berserk / death flash
 *   3 shaftAmbientLight   hemispheric teal-sky / violet-ground fill; berserk ember
 *
 * Mood (all driven by sim dt, never wall-clock):
 *   - berserk (Weaver < 50% HP): the whole shaft drops into a dark, low
 *     saturation oxblood-charcoal range; red-orange survives only as thin rim
 *     light on edges, light-shaft cores and a few embers (slow pulse), so
 *     saturated red keeps meaning THREAT and entities out-value the walls
 *   - Weaver death (the climax, timed in cinematic real time so it plays out
 *     across the slow-mo): behind the burst the shaft drops darker and
 *     desaturated (contrast frames the shatter) while narrow gold god rays,
 *     an expanding light front and rim light on the architecture radiate
 *     from the death point and the cast's key / rim lights turn gold. Once
 *     the burst has played, the shaft settles into a warm "dawn" palette
 *     that stays behind the victory card. Exposure is never pumped.
 *   - player at 1 HP: subtle red pulse (backdrop edges + post vignette)
 *   - player death: dusky, rose-tinted shaft (~half brightness, still legible)
 *   - GAME_RESET restores the calm palette.
 */

const TWO_PI = Math.PI * 2;
const IMPACT_DECAY = 3.5;

// Climax timeline, in cinematic real seconds after WEAVER_DIED (the death
// slow-mo runs ~3.5 s of real time before GAME_WIN freezes the scene).
const CLIMAX_ATTACK = 0.06;
const CLIMAX_HOLD = 1.3;
const CLIMAX_SETTLE = 1.7;
/** Background darkening behind the shatter: full through the hold, gone by the end card. */
const CLIMAX_BURST_RELEASE_START = 1.1;
const CLIMAX_BURST_RELEASE_END = 2.6;
/** Residual radial light from the death point once settled (behind the victory card). */
const CLIMAX_REST = 0.3;
/** Extra punch at the very start of the burst, decaying quickly. */
const CLIMAX_PUNCH = 0.12;
const CLIMAX_FRONT_START = 3.0;
const CLIMAX_FRONT_TRAVEL = 78.0;
const CLIMAX_FRONT_TIME = 1.4;
/** Berserk red clears fast at the kill, so the burst plays on a dark neutral shaft. */
const CLIMAX_RED_FADE = 0.35;
// Dawn only rises once the burst has played (the end card lands ~3.5 s in).
const CLIMAX_DAWN_START = 1.0;
const CLIMAX_DAWN_FULL = 2.9;
const CLIMAX_RAY_DRIFT = 0.05;
const BERSERK_PULSE_HZ = 0.4;
const LOW_HP_PULSE_HZ = 1.1;

const KEY_CALM = new BABYLON.Color3(1.0, 0.94, 0.86);
const KEY_DANGER = new BABYLON.Color3(1.0, 0.62, 0.45);
const RIM_CALM = new BABYLON.Color3(0.55, 0.86, 1.0);
const RIM_DANGER = new BABYLON.Color3(1.0, 0.55, 0.4);
const SKY_CALM = new BABYLON.Color3(0.42, 0.52, 0.72);
// Muted, near-neutral warm fill: berserk reads on the shaft's edges, never as
// a red cast on the cast (brown wall bugs must keep their own colour).
const SKY_DANGER = new BABYLON.Color3(0.6, 0.47, 0.45);
const GROUND_CALM = new BABYLON.Color3(0.1, 0.05, 0.16);
const GROUND_DANGER = new BABYLON.Color3(0.16, 0.05, 0.04);
const WEAVER_IDLE = new BABYLON.Color3(0.38, 0.32, 0.75);
const WEAVER_BERSERK = new BABYLON.Color3(1.0, 0.231, 0.122); // #ff3b1f
const FLASH_GOLD = new BABYLON.Color3(1.0, 0.86, 0.58);
const IMPACT_HOT = new BABYLON.Color3(1.0, 0.6, 0.72);
// Climax / dawn light on the cast: warm white-gold key and rim, amber fill.
const KEY_DAWN = new BABYLON.Color3(1.0, 0.82, 0.56);
const RIM_DAWN = new BABYLON.Color3(1.0, 0.8, 0.5);
const SKY_DAWN = new BABYLON.Color3(0.7, 0.54, 0.34);
const GROUND_DAWN = new BABYLON.Color3(0.16, 0.08, 0.03);
const VIGNETTE_CALM = new BABYLON.Color3(0.03, 0.0, 0.07);
// Dark oxblood: the berserk frame edges sink, they do not glow red.
const VIGNETTE_EMBER = new BABYLON.Color3(0.2, 0.05, 0.04);
const VIGNETTE_BURST = new BABYLON.Color3(0.02, 0.015, 0.012);
const VIGNETTE_BLOOD = new BABYLON.Color3(0.62, 0.0, 0.03);
const VIGNETTE_DAWN = new BABYLON.Color3(0.34, 0.16, 0.04);

function smooth01(e0: number, e1: number, x: number): number {
  const k = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return k * k * (3 - 2 * k);
}

function approach(value: number, target: number, step: number): number {
  if (value < target) return Math.min(target, value + step);
  if (value > target) return Math.max(target, value - step);
  return value;
}

export class LightingSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;
  readonly initPhase = InitPhase.World;

  private _tracker = new SubscriptionTracker();
  private keyLight: BABYLON.DirectionalLight | null = null;
  private rimLight: BABYLON.DirectionalLight | null = null;
  private weaverLight: BABYLON.PointLight | null = null;
  private ambientLight: BABYLON.HemisphericLight | null = null;

  private readonly hueColor = WEAVER_IDLE.clone();
  private readonly weaverColor = WEAVER_IDLE.clone();
  private readonly tmpColor = new BABYLON.Color3();
  private readonly tmpColor2 = new BABYLON.Color3();

  private simTime = 0;
  private danger = 0;
  private dangerTarget = 0;
  private lowHp = 0;
  private lowHpTarget = 0;
  private playerDeath = 0;
  private playerDead = false;
  /** Cinematic real seconds since WEAVER_DIED; -1 = no climax. */
  private climaxAge = -1;
  /** Berserk level at the kill: the red the climax light starts from. */
  private climaxRedStart = 0;
  private flashX = 0;
  private flashY = 30;
  private impact = 0;
  private duckIntensity = 1.0;
  private exposureApplied = -1;

  constructor(private context: SystemContext) {}

  public init(): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    this.keyLight = new BABYLON.DirectionalLight(
      "shaftKeyLight",
      new BABYLON.Vector3(0.36, -0.58, 0.73),
      scene
    );
    this.keyLight.intensity = 1.25;
    this.keyLight.diffuse = KEY_CALM.clone();
    this.keyLight.specular = new BABYLON.Color3(0.22, 0.21, 0.2);

    this.rimLight = new BABYLON.DirectionalLight(
      "shaftRimLight",
      new BABYLON.Vector3(0.12, -0.5, -0.86),
      scene
    );
    this.rimLight.intensity = 1.6;
    this.rimLight.diffuse = RIM_CALM.clone();
    this.rimLight.specular = new BABYLON.Color3(0.45, 0.7, 0.85);

    this.weaverLight = new BABYLON.PointLight(
      "weaverEmotionLight",
      new BABYLON.Vector3(0, 34, -5.5),
      scene
    );
    this.weaverLight.intensity = 1.6;
    this.weaverLight.range = 18.0;
    this.weaverLight.diffuse = this.weaverColor.clone();
    this.weaverLight.specular = new BABYLON.Color3(0.2, 0.2, 0.2);

    this.ambientLight = new BABYLON.HemisphericLight(
      "shaftAmbientLight",
      new BABYLON.Vector3(0.1, 1, -0.25),
      scene
    );
    this.ambientLight.intensity = 0.38;
    this.ambientLight.diffuse = SKY_CALM.clone();
    this.ambientLight.groundColor = GROUND_CALM.clone();
    this.ambientLight.specular = new BABYLON.Color3(0, 0, 0);

    const broker = this.context.broker;

    this._tracker.add(
      broker.subscribe(GameEvent.WEAVER_STATE_CHANGE, (payload) => {
        if (payload.hue) this.setWeaverHue(payload.hue);
        if (payload.state.endsWith("(BERSERK)")) {
          this.dangerTarget = 1;
        } else if (payload.state.includes("DEFEATED")) {
          this.dangerTarget = 0;
        }
      })
    );

    this._tracker.add(
      broker.subscribe(GameEvent.WEAVER_HEALTH_CHANGED, ({ hp, maxHp }) => {
        if (hp <= 0 || maxHp <= 0) {
          this.dangerTarget = 0;
        } else {
          this.dangerTarget = hp / maxHp < 0.5 ? 1 : 0;
        }
      })
    );

    this._tracker.add(
      broker.subscribe(GameEvent.PLAYER_HEALTH_CHANGED, ({ hp }) => {
        this.lowHpTarget = hp > 0 && hp <= 1 ? 1 : 0;
      })
    );

    this._tracker.add(
      broker.subscribe(GameEvent.WEAVER_DAMAGED, (payload) => {
        if (payload && payload.amount > 0) {
          this.impact = 1;
          if (payload.amount >= 25) this.duckIntensity = Math.min(this.duckIntensity, 0.6);
          this.captureWeaverPosition();
        }
      })
    );

    this._tracker.add(
      broker.subscribe(GameEvent.PLAYER_DAMAGED, (payload) => {
        if (payload && payload.amount > 0 && payload.source !== "TETHER_SNAP") {
          this.duckIntensity = Math.min(this.duckIntensity, 0.7);
        }
      })
    );

    this._tracker.add(
      broker.subscribe(GameEvent.WEAVER_DIED, () => {
        if (this.climaxAge >= 0) return;
        this.captureWeaverPosition();
        this.climaxAge = 0;
        // Start from the berserk red the kill landed in (it never reverts to
        // calm teal first); the climax light then takes over.
        this.climaxRedStart = Math.max(this.danger, this.dangerTarget > 0 ? 1 : 0);
        this.danger = this.climaxRedStart;
        this.dangerTarget = 0;
        // No hit-duck under the climax: the kill lights the shaft up.
        this.duckIntensity = Math.max(this.duckIntensity, 0.85);
      })
    );

    this._tracker.add(
      broker.subscribe(GameEvent.PLAYER_DIED, () => {
        this.playerDead = true;
        this.lowHpTarget = 0;
      })
    );

    this._tracker.add(
      broker.subscribe(GameEvent.GAME_RESET, () => {
        this.danger = 0;
        this.dangerTarget = 0;
        this.lowHp = 0;
        this.lowHpTarget = 0;
        this.playerDeath = 0;
        this.playerDead = false;
        this.climaxAge = -1;
        this.climaxRedStart = 0;
        this.impact = 0;
        this.duckIntensity = 1.0;
        this.hueColor.copyFrom(WEAVER_IDLE);
        this.weaverColor.copyFrom(WEAVER_IDLE);
      })
    );
  }

  private captureWeaverPosition(): void {
    const node = this.context.visualQuery.getTransformNode(this.context.refs.weaver);
    if (node) {
      this.flashX = node.position.x;
      this.flashY = node.position.y;
    }
  }

  private setWeaverHue(hex: string): void {
    const c = ColorCache.getColor(hex);
    const lum = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
    // "#121212"-style hues mean "no accent": keep a cool violet carapace light.
    if (lum < 0.12) this.hueColor.copyFrom(WEAVER_IDLE);
    else this.hueColor.copyFrom(c);
  }

  public update(dt: number): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene || !this.weaverLight) return;

    this.simTime += dt;
    const t = this.simTime;

    // ---- climax envelope (cinematic real time, so it spans the slow-mo) ----
    let peak = 0;
    let dawn = 0;
    let front = 0;
    let rayDrift = 0;
    let burst = 0;
    if (this.climaxAge >= 0) {
      const ts = this.context.runtime.activeTimeScale;
      this.climaxAge += ts < 0.999 ? dt / Math.max(ts, 0.05) : dt;
      const age = this.climaxAge;
      const settle = smooth01(CLIMAX_HOLD, CLIMAX_HOLD + CLIMAX_SETTLE, age);
      peak =
        smooth01(0, CLIMAX_ATTACK, age) *
        (1 + CLIMAX_PUNCH * Math.exp(-age * 5.0)) *
        (1 - (1 - CLIMAX_REST) * settle);
      dawn = smooth01(CLIMAX_DAWN_START, CLIMAX_DAWN_FULL, age);
      const k = Math.min(1, age / CLIMAX_FRONT_TIME);
      front = CLIMAX_FRONT_START + CLIMAX_FRONT_TRAVEL * (1 - Math.pow(1 - k, 2.2));
      rayDrift = age * CLIMAX_RAY_DRIFT;
      burst =
        smooth01(0, CLIMAX_ATTACK, age) *
        (1 - smooth01(CLIMAX_BURST_RELEASE_START, CLIMAX_BURST_RELEASE_END, age));
      // Berserk red clears in the first beat of the burst.
      this.danger = this.climaxRedStart * (1 - smooth01(0, CLIMAX_RED_FADE, age));
    }
    const glow = Math.max(Math.min(1, peak), dawn * 0.6);

    // ---- mood state (sim time) ----
    if (this.climaxAge < 0) this.danger = approach(this.danger, this.dangerTarget, dt * 1.4);
    this.lowHp = approach(this.lowHp, this.lowHpTarget, dt * 2.5);
    this.playerDeath = approach(this.playerDeath, this.playerDead ? 1 : 0, dt * (this.playerDead ? 8 : 3));
    this.impact = Math.max(0, this.impact - dt * IMPACT_DECAY);
    if (this.duckIntensity < 1.0) this.duckIntensity = Math.min(1.0, this.duckIntensity + dt * 4.0);

    const dangerPulse = 0.78 + 0.22 * Math.sin(t * TWO_PI * BERSERK_PULSE_HZ);
    const dangerLevel = this.danger * dangerPulse;
    const beat = 0.5 + 0.5 * Math.sin(t * TWO_PI * LOW_HP_PULSE_HZ);
    const lowPulse = this.lowHp * (0.35 + 0.65 * beat * beat);

    // Track the Live Weaver hue (strike/dash accents change within states).
    const ai = this.context.stores.get<WeaverAIComponent>("weaverAI").get(this.context.refs.weaver);
    if (ai && ai.hue) this.setWeaverHue(ai.hue);

    // ---- lights ----
    // Player death keeps the cast lit (dimmed ~20%) so the Weaver stays
    // recognisable behind the defeat card. The climax turns the cast's key,
    // rim and fill warm gold (debris and silk glint gold) without touching
    // exposure.
    const duck = this.duckIntensity * (1 - this.playerDeath * 0.2);
    const warm = Math.max(Math.min(1, peak), dawn);
    if (this.keyLight) {
      BABYLON.Color3.LerpToRef(KEY_CALM, KEY_DANGER, this.danger * 0.35, this.keyLight.diffuse);
      BABYLON.Color3.LerpToRef(this.keyLight.diffuse, KEY_DAWN, warm, this.keyLight.diffuse);
      this.keyLight.intensity = (1.25 + peak * 0.3) * duck;
    }
    if (this.rimLight) {
      BABYLON.Color3.LerpToRef(RIM_CALM, RIM_DANGER, this.danger * 0.2, this.rimLight.diffuse);
      BABYLON.Color3.LerpToRef(this.rimLight.diffuse, RIM_DAWN, warm * 0.65, this.rimLight.diffuse);
      this.rimLight.intensity = (1.6 + peak * 0.9) * duck;
    }
    if (this.ambientLight) {
      BABYLON.Color3.LerpToRef(SKY_CALM, SKY_DANGER, dangerLevel, this.ambientLight.diffuse);
      BABYLON.Color3.LerpToRef(this.ambientLight.diffuse, SKY_DAWN, warm, this.ambientLight.diffuse);
      BABYLON.Color3.LerpToRef(GROUND_CALM, GROUND_DANGER, dangerLevel, this.ambientLight.groundColor);
      BABYLON.Color3.LerpToRef(this.ambientLight.groundColor, GROUND_DAWN, warm, this.ambientLight.groundColor);
      this.ambientLight.intensity = (0.38 + dangerLevel * 0.04 + glow * 0.1 - burst * 0.1) * duck;
    }

    // The Weaver's own light carries its hue (berserk red) onto nearby parts;
    // at the climax it becomes a warm gold source at the death position.
    BABYLON.Color3.LerpToRef(this.hueColor, WEAVER_BERSERK, this.danger, this.tmpColor);
    BABYLON.Color3.LerpToRef(this.weaverColor, this.tmpColor, Math.min(1, dt * 5.0), this.weaverColor);
    BABYLON.Color3.LerpToRef(this.weaverColor, FLASH_GOLD, Math.min(1, warm * 1.3), this.weaverLight.diffuse);
    // At the kill it stays modest: the core must not blow the frame out.
    this.weaverLight.intensity = (1.6 + dangerLevel * 0.9 + this.impact * 1.2) * duck + Math.min(1, peak) * 0.45;
    this.weaverLight.range = 18.0 + glow * 8.0;

    const weaverNode = this.context.visualQuery.getTransformNode(this.context.refs.weaver);
    let wx = this.flashX;
    let wy = this.flashY;
    if (weaverNode && this.climaxAge < 0) {
      wx = weaverNode.position.x;
      wy = weaverNode.position.y;
      this.weaverLight.position.set(wx, wy + 1.4, weaverNode.position.z - 5.5);
    } else if (this.climaxAge >= 0) {
      this.weaverLight.position.set(this.flashX, this.flashY, -6.0);
    }

    scene.environmentIntensity =
      POST_PROCESSING_PRESETS.RENDERER.ENVIRONMENT_INTENSITY * duck + Math.min(1, peak) * 0.1;

    // ---- atmosphere ----
    const atmosphere = ArenaAtmosphere.forScene(scene);
    if (atmosphere) {
      // The top-down shafts make way for the radial climax rays, then return
      // as warm dawn light from the opening.
      // In berserk only their thin cores survive (as red-orange accents).
      const rayStrength = (1.0 - this.danger * 0.2) * (1 - Math.min(1, peak) * 0.75) + dawn * 0.45;
      atmosphere.setMood(t, dangerLevel, lowPulse, this.playerDeath, rayStrength, dawn);
      atmosphere.setClimax(this.flashX, this.flashY, peak, dawn, front, rayDrift, burst);

      if (this.impact > 0 && this.climaxAge < 0) {
        const ring = 2.5 + (1 - this.impact) * 14.0;
        atmosphere.setFlash(this.flashX, this.flashY, this.impact * 0.28, ring, IMPACT_HOT.r, IMPACT_HOT.g, IMPACT_HOT.b);
      } else {
        atmosphere.setFlash(this.flashX, this.flashY, 0, 0, 0, 0, 0);
      }

      // Weaver light spill on the shaft behind it (hue, berserk ember). Kept
      // tight (and tighter in berserk) so red reads as the Weaver's threat
      // aura, not as a shaft-wide flood. After the kill the body is gone, so
      // the spill fades out.
      const spill = (0.035 + dangerLevel * 0.012) * (1 - warm);
      this.weaverColor.scaleToRef(spill, this.tmpColor2);
      atmosphere.setWeaverGlow(wx, wy, 1.0, 9.0 - dangerLevel * 2.5, this.tmpColor2.r, this.tmpColor2.g, this.tmpColor2.b);

      const playerNode = this.context.visualQuery.getTransformNode(this.context.refs.player);
      if (playerNode) {
        atmosphere.setHeroGlow(
          playerNode.position.x,
          playerNode.position.y,
          this.playerDead ? 0 : 0.16 + glow * 0.1,
          this.playerDead ? 0 : glow * 0.45
        );
      }
    }

    // ---- post-process mood (plain fields: no material invalidation) ----
    const ip = scene.imageProcessingConfiguration;
    if (ip) {
      const preset = POST_PROCESSING_PRESETS.RENDERER;
      // Berserk and the death tint ride the vignette, i.e. the frame edges,
      // never the centre of the play space. The climax burst closes the frame
      // down to a dark neutral (contrast frames the shatter); the dawn then
      // opens it up and warms its edges to amber.
      ip.vignetteWeight =
        preset.VIGNETTE_WEIGHT +
        dangerLevel * 0.3 +
        lowPulse * 0.9 +
        this.playerDeath * 0.4 +
        burst * 0.6 -
        dawn * 0.25;
      BABYLON.Color3.LerpToRef(VIGNETTE_CALM, VIGNETTE_EMBER, dangerLevel * 0.8, this.tmpColor);
      BABYLON.Color3.LerpToRef(
        this.tmpColor,
        VIGNETTE_BLOOD,
        Math.max(lowPulse * 0.6, this.playerDeath * 0.6),
        this.tmpColor
      );
      // The frame edges sink to a dark neutral during the burst, then warm to
      // amber as the palette settles into dawn.
      BABYLON.Color3.LerpToRef(this.tmpColor, VIGNETTE_BURST, burst * 0.8, this.tmpColor);
      BABYLON.Color3.LerpToRef(this.tmpColor, VIGNETTE_DAWN, dawn * 0.85, this.tmpColor);
      ip.vignetteColor.r = this.tmpColor.r;
      ip.vignetteColor.g = this.tmpColor.g;
      ip.vignetteColor.b = this.tmpColor.b;

      // Exposure is a setter that invalidates materials: only touch it while it
      // changes. The climax never pumps exposure (that washed the whole frame
      // out); the light lives in the shaft itself.
      const exposure = preset.EXPOSURE;
      if (Math.abs(exposure - this.exposureApplied) > 1e-3) {
        ip.exposure = exposure;
        this.exposureApplied = exposure;
      }
    }
  }

  public dispose(): void {
    this._tracker.clear();
    if (this.keyLight) this.keyLight.dispose();
    if (this.rimLight) this.rimLight.dispose();
    if (this.weaverLight) this.weaverLight.dispose();
    if (this.ambientLight) this.ambientLight.dispose();
    this.keyLight = null;
    this.rimLight = null;
    this.weaverLight = null;
    this.ambientLight = null;
  }
}
