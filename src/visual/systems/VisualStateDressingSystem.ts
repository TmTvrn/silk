import {
  ColorCache,
  solveSpringDamper,
  solveScaleSpring,
  collectPBRMaterials,
  SubscriptionTracker
} from "../../core/utils/EngineUtils";
import { SilkMaterialPlugin } from "../lighting/SilkMaterialPlugin";
import { VISUAL_JUICE_CONFIG, WEAVER_AI_TUNING } from "../../core/engine/ArenaConfig";
import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import { SystemContext } from "../../core/engine/SystemContext";
import { GameEvent } from "../../core/events/GameEvents";
import {
  ActorCosmeticComponent,
  HealthBugComponent,
  HealthComponent,
  WeaverAIComponent,
  TransformComponent,
  TraversalStateComponent
} from "../../core/ecs/Components";
import { EntityId } from "../../core/ecs/Entity";
import { getPlayerLarvaRig, PLAYER_LARVA_VISUAL } from "../mesh/PlayerSilkVisualFactory";
import {
  FAUNA_VISUAL,
  FaunaDressingHandles,
  getFaunaDressingHandles,
  getHealthBugVisualRig
} from "../mesh/FaunaVisualFactory";
import {
  getWeaverVisualRig,
  WEAVER_VISUAL_DRESSING,
  WeaverPoseState,
  WeaverVisualRig
} from "../mesh/WeaverVisualFactory";
import { ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import { WeaverPoseDriver } from "./WeaverPoseDriver";
import * as BABYLON from "@babylonjs/core";

interface CachedBodyParts {
  abdomen: BABYLON.TransformNode;
  cephalothorax: BABYLON.TransformNode;
  head: BABYLON.TransformNode;
}

/** Local dressing tuning (kept here so ArenaConfig stays untouched). */
const DRESSING_TUNING = {
  /** Envelope decay after the gameplay hitFlashTimer (0.06 s) expires. */
  HIT_FLASH_DECAY: 14.0,
  /** How much of the state colour tints the pearl body (rim keeps its identity). */
  PLAYER_STATE_TINT: 0.36,
  PLAYER_STATE_TINT_CLAMP: 1.4,
  PLAYER_TRAPPED_BODY_DIM: 0.72,
  PLAYER_TRAPPED_RIM: 0.75,
  COCOON_GROWTH_PER_MASS: 0.16,
  COCOON_MAX_EXTRA_MASS: 5,
  COCOON_SPIN: 0.55,
  BERSERK_BLEND_IN: 3.2,
  BERSERK_BLEND_OUT: 6.0,
  BERSERK_PULSE_RATE: 6.2,
  BERSERK_RING_RATE: 0.85,
  /** Larva fling/impact visibility envelopes. */
  LARVA_LAUNCH_BLEND: 12.0,
  LARVA_IMPACT_DECAY: 4.2,
  /** Flash envelope above which the wider ink outline hull is switched on. */
  LARVA_FLASH_OUTLINE_ON: 0.12,
  /** Hourglass wind-up pulse rate (rad/s): slow at the start, frantic right before release. */
  HOURGLASS_RATE_MIN: 5.0,
  HOURGLASS_RATE_MAX: 30.0,
  /** Hourglass emissive gain: base, ramp with progress, pulse depth, release snap. */
  HOURGLASS_GAIN_BASE: 1.0,
  HOURGLASS_GAIN_RAMP: 1.7,
  HOURGLASS_PULSE_MIN: 0.25,
  HOURGLASS_PULSE_RAMP: 1.0,
  HOURGLASS_SNAP_GAIN: 1.4,
  /** Additive hourglass bloom alpha (calm = hidden). */
  HOURGLASS_GLOW_BASE: 0.1,
  HOURGLASS_GLOW_RAMP: 0.4,
  /** Fauna berserk heat (serrations/needles flicker) and armed health-bug warning pulse. */
  FAUNA_BERSERK_FLICKER_RATE: 9.0,
  HEALTH_WARN_PULSE_RATE: 13.0
} as const;

const TELEGRAPH_HEX = "#dffe00";
const BERSERK_WINDUP_HEX = "#ff3b1f";
/** Wind-up accent: acid lime normally, hot amber-white over the berserk red. */
const WINDUP_LIME = new BABYLON.Color3(0.875, 0.996, 0.0);
const WINDUP_BERSERK = new BABYLON.Color3(1.0, 0.72, 0.36);
/**
 * Hourglass during a berserk attack wind-up: hot red-orange (danger), not lime. Linear
 * values with a small green share so ACES keeps it red-orange at high gain (not peach).
 */
const HOURGLASS_BERSERK_ATTACK = new BABYLON.Color3(1.0, 0.075, 0.014);
/** Berserk resting hourglass: a deep crimson heartbeat, darker than the attack tell. */
const HOURGLASS_BERSERK_IDLE = new BABYLON.Color3(0.62, 0.035, 0.03);

export class VisualStateDressingSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;

  private currentEmissiveColor = new BABYLON.Color3(0.05, 0.15, 0.05);
  private readonly _targetEmissiveColor = new BABYLON.Color3();
  private readonly _scratchColor = new BABYLON.Color3();
  private readonly _scratchColorB = new BABYLON.Color3();
  private readonly _accent = new BABYLON.Color3();

  private visualClock = 0.0;

  private readonly _weaverTargetQuat = new BABYLON.Quaternion();
  private readonly _rollQuat = new BABYLON.Quaternion();

  private playerFlash = 0.0;
  private larvaLaunch = 0.0;
  private larvaImpact = 0.0;
  private weaverFlash = 0.0;
  private berserkFlag = false;
  private berserkBlend = 0.0;

  private hourglassPhase = 0.0;
  private readonly _hourglassAccent = new BABYLON.Color3();
  private faunaScene: BABYLON.Scene | null = null;
  private faunaHandles: FaunaDressingHandles | null = null;
  /** Bound once: per-frame health-bug dressing without a closure allocation. */
  private readonly dressHealthBug = (id: EntityId, bug: HealthBugComponent): void => {
    this.applyHealthBugDressing(id, bug);
  };

  private weaverMaterialsNode: BABYLON.AbstractMesh | null = null;
  private weaverMaterials: BABYLON.PBRMaterial[] = [];

  private readonly _tracker = new SubscriptionTracker();
  private readonly poseDriver: WeaverPoseDriver;
  /** The in-world larva hidden while the title screen is up (it has its own larva). */
  private titleHiddenLarva: BABYLON.TransformNode | null = null;

  constructor(private context: SystemContext) {
    this.poseDriver = new WeaverPoseDriver(context);
  }

  public init(): void {
    const threshold = WEAVER_AI_TUNING.BERSERK_HP_THRESHOLD;
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_STATE_CHANGE, (payload) => {
        if (payload.state.endsWith("(BERSERK)")) {
          this.berserkFlag = true;
        }
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_HEALTH_CHANGED, ({ hp, maxHp }) => {
        if (maxHp > 0) {
          this.berserkFlag = hp < maxHp * threshold;
        }
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DAMAGED, () => {
        // The fling landed: the larva flares so it stays readable inside the burst.
        this.larvaImpact = 1.0;
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.WEAVER_DIED, () => {
        // The death burst is the brightest moment of the match: the larva gets the same
        // dark backing + thick ink outline as a landed fling, so it never melts into it.
        this.larvaImpact = 1.0;
      })
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_STARTED, () => this.revealTitleLarva())
    );
    this._tracker.add(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.revealTitleLarva();
        this.berserkFlag = false;
        this.berserkBlend = 0.0;
        this.weaverFlash = 0.0;
        this.playerFlash = 0.0;
        this.larvaLaunch = 0.0;
        this.larvaImpact = 0.0;
        this.hourglassPhase = 0.0;
        this.applyWeaverBerserkVisibility(0.0);
        const rig = getWeaverVisualRig(
          this.context.visualQuery.getTransformNode(this.context.refs.weaver)
        );
        if (rig) this.poseDriver.reset(rig.pose);
      })
    );
  }

  public dispose(): void {
    this._tracker.clear();
  }

  public update(dt: number): void {
    this.visualClock += dt;

    const wAI = this.context.stores
      .get<WeaverAIComponent>("weaverAI")
      .get(this.context.refs.weaver);
    const cosmetics = this.context.stores.get<ActorCosmeticComponent>("cosmetic");
    const transformStore = this.context.stores.get<TransformComponent>("transform");

    const playerCosmetic = cosmetics.get(this.context.refs.player);
    if (playerCosmetic && playerCosmetic.hitFlashTimer !== undefined && playerCosmetic.hitFlashTimer > 0) {
      playerCosmetic.hitFlashTimer = Math.max(0, playerCosmetic.hitFlashTimer - dt);
    }
    const weaverCosmetic = cosmetics.get(this.context.refs.weaver);
    if (weaverCosmetic && weaverCosmetic.hitFlashTimer !== undefined && weaverCosmetic.hitFlashTimer > 0) {
      weaverCosmetic.hitFlashTimer = Math.max(0, weaverCosmetic.hitFlashTimer - dt);
    }

    if (wAI) {
      wAI.damageShearTime += dt;
      if (wAI.damageShearIntensity > 0.0) {
        wAI.damageShearIntensity = Math.max(0.0, wAI.damageShearIntensity - dt * 1.75);
      }
    }

    const weaverId = this.context.refs.weaver;
    const cosmetic = cosmetics.get(weaverId);
    const wTrans = transformStore.get(weaverId);

    if (cosmetic && wTrans) {
      wTrans.prevScaleX = wTrans.scaleX!;
      wTrans.prevScaleY = wTrans.scaleY!;
      wTrans.prevScaleZ = wTrans.scaleZ!;

      solveScaleSpring(
        wTrans,
        cosmetic.targetScaleX,
        cosmetic.targetScaleY,
        cosmetic.targetScaleZ,
        dt,
        cosmetic.springStiffness,
        cosmetic.springDamping
      );

      const currentRoll = cosmetic.currentRoll ?? 0;
      const rollVel = cosmetic.rollVel ?? 0;
      const rollSpring = solveSpringDamper(
        currentRoll,
        cosmetic.rotationAngle,
        rollVel,
        dt,
        cosmetic.springStiffness * 0.6,
        cosmetic.springDamping
      );
      cosmetic.currentRoll = rollSpring.value;
      cosmetic.rollVel = rollSpring.velocity;

      const currentWobble = cosmetic.currentWobble ?? 0;
      const wobbleVel = cosmetic.wobbleVel ?? 0;
      const wobbleSpring = solveSpringDamper(
        currentWobble,
        cosmetic.wobbleAngle ?? 0,
        wobbleVel,
        dt,
        cosmetic.springStiffness * 0.8,
        cosmetic.springDamping
      );
      cosmetic.currentWobble = wobbleSpring.value;
      cosmetic.wobbleVel = wobbleSpring.velocity;

      BABYLON.Quaternion.RotationYawPitchRollToRef(
        0,
        0,
        cosmetic.currentWobble,
        this._weaverTargetQuat
      );
      BABYLON.Quaternion.RotationAxisToRef(BABYLON.Axis.Z, cosmetic.currentRoll, this._rollQuat);
      this._weaverTargetQuat.multiplyInPlace(this._rollQuat);

      wTrans.qx = this._weaverTargetQuat.x;
      wTrans.qy = this._weaverTargetQuat.y;
      wTrans.qz = this._weaverTargetQuat.z;
      wTrans.qw = this._weaverTargetQuat.w;
    }

    this.updateAestheticDressing(dt);
  }

  /**
   * Title world: before the match starts the in-world larva is hidden (the title screen
   * hangs its own larva from the "I"). Edge-triggered so the death effect, which may hide
   * or clone larva parts mid-match, is never overridden.
   */
  public render(): void {
    if (this.context.runtime.gameStarted) {
      if (this.titleHiddenLarva) this.revealTitleLarva();
      return;
    }
    const pNode = this.context.visualQuery.getTransformNode(this.context.refs.player);
    if (!pNode || pNode === this.titleHiddenLarva) return;
    pNode.setEnabled(false);
    this.titleHiddenLarva = pNode;
  }

  private revealTitleLarva(): void {
    const node = this.titleHiddenLarva;
    this.titleHiddenLarva = null;
    if (node && !node.isDisposed()) node.setEnabled(true);
  }

  private updateAestheticDressing(dt: number): void {
    this.dressPlayer(dt);
    this.dressWeaver(dt);
    this.dressFauna();
  }

  // ── Hero larva ─────────────────────────────────────────────────────────────
  private dressPlayer(dt: number): void {
    const cosmetics = this.context.stores.get<ActorCosmeticComponent>("cosmetic");
    const pId = this.context.refs.player;
    const pCosmetic = cosmetics.get(pId);
    if (!pCosmetic) return;

    const pNode = this.context.visualQuery.getTransformNode(pId);
    if (!(pNode instanceof BABYLON.AbstractMesh)) return;

    const travs = this.context.stores.get<TraversalStateComponent>("traversal");
    const pTrav = travs ? travs.get(pId) : undefined;

    // Fling + impact envelopes (the larva must never vanish inside its own hit burst).
    const launching = !!pTrav && pTrav.state === "LAUNCHING";
    this.larvaLaunch +=
      ((launching ? 1.0 : 0.0) - this.larvaLaunch) * (1.0 - Math.exp(-dt * DRESSING_TUNING.LARVA_LAUNCH_BLEND));
    this.larvaImpact *= Math.exp(-dt * DRESSING_TUNING.LARVA_IMPACT_DECAY);
    if (this.larvaImpact < 0.003) this.larvaImpact = 0.0;

    // State tint (wall-stick pink, launch white, overload red...) eases in.
    const clampTint = DRESSING_TUNING.PLAYER_STATE_TINT_CLAMP;
    this._targetEmissiveColor.set(
      Math.min(clampTint, pCosmetic.emissiveR ?? 0.1),
      Math.min(clampTint, pCosmetic.emissiveG ?? 0.0),
      Math.min(clampTint, pCosmetic.emissiveB ?? 0.2)
    );
    BABYLON.Color3.LerpToRef(
      this.currentEmissiveColor,
      this._targetEmissiveColor,
      1.0 - Math.exp(-dt * 12.0),
      this.currentEmissiveColor
    );

    if (pCosmetic.hitFlashTimer !== undefined && pCosmetic.hitFlashTimer > 0) {
      this.playerFlash = 1.0;
    } else {
      this.playerFlash *= Math.exp(-dt * DRESSING_TUNING.HIT_FLASH_DECAY);
      if (this.playerFlash < 0.002) this.playerFlash = 0.0;
    }

    const rig = getPlayerLarvaRig(pNode);
    if (!rig) return;

    const trapped = !!(pTrav && pTrav.isWebTrapped);
    const tintScale = DRESSING_TUNING.PLAYER_STATE_TINT * VISUAL_JUICE_CONFIG.EMISSIVE.PLAYER_EMISSIVE_SCALE;
    const bodyDim = trapped ? DRESSING_TUNING.PLAYER_TRAPPED_BODY_DIM : 1.0;
    const base = PLAYER_LARVA_VISUAL.BASE_EMISSIVE;
    const impact = this.larvaImpact;
    const launch = this.larvaLaunch;
    // Impact: a short self-lit flare on the pearl body (stays below a white-out).
    const glow = 1.0 + impact * 0.3 + launch * 0.1;
    const er = (base.r + this.currentEmissiveColor.r * tintScale) * bodyDim * glow;
    const eg = (base.g + this.currentEmissiveColor.g * tintScale) * bodyDim * glow;
    const eb = (base.b + this.currentEmissiveColor.b * tintScale) * bodyDim * glow;
    rig.bodyMaterial.emissiveColor.set(er, eg, eb);
    rig.headMaterial.emissiveColor.set(er, eg, eb);

    const rimIntensity =
      PLAYER_LARVA_VISUAL.RIM_INTENSITY *
      (trapped ? DRESSING_TUNING.PLAYER_TRAPPED_RIM : 1.0) *
      (1.0 + launch * PLAYER_LARVA_VISUAL.LAUNCH_RIM_BOOST + impact * PLAYER_LARVA_VISUAL.IMPACT_RIM_BOOST);
    BABYLON.Color3.LerpToRef(
      PLAYER_LARVA_VISUAL.RIM_COLOR,
      PLAYER_LARVA_VISUAL.IMPACT_GLOW_COLOR,
      Math.min(1.0, impact + launch * 0.4),
      this._scratchColor
    );
    for (let i = 0; i < rig.rimPlugins.length; i++) {
      const plugin = rig.rimPlugins[i];
      plugin.rimIntensity = rimIntensity;
      plugin.rimColor.copyFrom(this._scratchColor);
      plugin.flashAmount = this.playerFlash;
    }

    // Halo: soft cyan-white presence, violet while cocooned, flares on hit and impact.
    const haloColor = trapped ? PLAYER_LARVA_VISUAL.COCOON_SHELL_COLOR : PLAYER_LARVA_VISUAL.HALO_COLOR;
    BABYLON.Color3.LerpToRef(haloColor, PLAYER_LARVA_VISUAL.IMPACT_GLOW_COLOR, impact, this._scratchColorB);
    BABYLON.Color3.LerpToRef(
      this._scratchColorB,
      PLAYER_LARVA_VISUAL.HIT_FLASH_COLOR,
      this.playerFlash * 0.8,
      rig.haloMaterial.emissiveColor
    );
    // Impact and hits never add light around the hero (that is what washed it out inside
    // white bursts); the flare goes to the rim, the surroundings go darker instead.
    rig.haloMaterial.alpha =
      PLAYER_LARVA_VISUAL.HALO_ALPHA * (trapped ? 1.3 : 1.0) * (1.0 - impact * 0.6) +
      this.playerFlash * 0.12 +
      launch * 0.05;
    const haloScale = 1.0 + launch * 0.1;
    rig.halo.scaling.set(haloScale, haloScale, 1.0);

    // Dark soft backing (always on): separates the pearl body from white bursts, the
    // reticle and bloom; deepest at impact and on a hit.
    const backingAlpha = Math.max(
      PLAYER_LARVA_VISUAL.BACKING_ALPHA_BASE,
      launch * PLAYER_LARVA_VISUAL.BACKING_ALPHA_LAUNCH,
      impact * PLAYER_LARVA_VISUAL.BACKING_ALPHA_IMPACT,
      this.playerFlash * PLAYER_LARVA_VISUAL.BACKING_ALPHA_LAUNCH
    );
    rig.backingMaterial.alpha = backingAlpha;
    const backingScale = 1.0 + impact * 0.3 + launch * 0.08;
    rig.backing.scaling.set(backingScale, backingScale, 1.0);

    // White flashes (fling impact, damage, the death burst): the ink outline thickens so the
    // pearl body keeps a hard dark edge and stays the highest-contrast shape on screen.
    const flashOutline = Math.max(impact, this.playerFlash) > DRESSING_TUNING.LARVA_FLASH_OUTLINE_ON;
    for (let i = 0; i < rig.flashOutlines.length; i++) {
      const hull = rig.flashOutlines[i];
      if (hull.isEnabled(false) !== flashOutline) hull.setEnabled(flashOutline);
    }

    this.dressCocoon(
      dt,
      rig.cocoonRoot,
      rig.cocoonLayers,
      rig.cocoonStrandMaterial,
      rig.cocoonShellMaterial,
      pTrav,
      trapped
    );
  }

  private dressCocoon(
    dt: number,
    root: BABYLON.TransformNode,
    layers: BABYLON.Mesh[],
    strandMat: BABYLON.StandardMaterial,
    shellMat: BABYLON.StandardMaterial,
    pTrav: TraversalStateComponent | undefined,
    trapped: boolean
  ): void {
    if (!trapped || !pTrav) {
      if (root.isEnabled(false)) root.setEnabled(false);
      return;
    }
    if (!root.isEnabled(false)) {
      root.setEnabled(true);
      root.rotation.set(0, 0, 0);
    }

    const mass = Math.max(1, pTrav.webMass ?? 1);
    for (let i = 0; i < layers.length; i++) {
      const want = mass >= i + 1;
      if (layers[i].isEnabled(false) !== want) layers[i].setEnabled(want);
    }

    const required = pTrav.escapeRequired && pTrav.escapeRequired > 0 ? pTrav.escapeRequired : 5;
    const progress = Math.max(0, Math.min(1, (pTrav.escapeProgress ?? 0) / required));
    const struggle =
      pTrav.webFlashTimer !== undefined ? Math.min(1.0, Math.max(0, pTrav.webFlashTimer) / 0.35) : 0.0;

    const extraMass = Math.min(mass - 1, DRESSING_TUNING.COCOON_MAX_EXTRA_MASS);
    const growth = 1.0 + extraMass * DRESSING_TUNING.COCOON_GROWTH_PER_MASS;
    const bulge = 1.0 + struggle * 0.12;
    root.scaling.set(growth * bulge, growth * (1.0 + struggle * 0.05), growth * bulge);

    let offX = 0;
    let offY = 0;
    const dir = pTrav.lastEscapeDirection;
    if (dir === "LEFT") offX = -1;
    else if (dir === "RIGHT") offX = 1;
    else if (dir === "UP") offY = 1;
    else if (dir === "DOWN") offY = -1;
    root.position.set(offX * struggle * 0.18, offY * struggle * 0.18, 0);
    root.rotation.y += dt * DRESSING_TUNING.COCOON_SPIN * (1.0 + struggle * 4.0);

    const fade = 1.0 - progress * 0.55;
    strandMat.alpha = Math.min(1.0, 0.95 * fade + struggle * 0.1);
    shellMat.alpha = Math.min(0.9, 0.5 * fade + struggle * 0.25 + extraMass * 0.04);
  }

  // ── Weaver ─────────────────────────────────────────────────────────────────
  private dressWeaver(dt: number): void {
    const cosmetics = this.context.stores.get<ActorCosmeticComponent>("cosmetic");
    const wId = this.context.refs.weaver;
    const wCosmetic = cosmetics.get(wId);
    if (!wCosmetic) return;

    const wNode = this.context.visualQuery.getTransformNode(wId);
    if (!(wNode instanceof BABYLON.AbstractMesh)) return;

    const wAI = this.context.stores.get<WeaverAIComponent>("weaverAI").get(wId);
    const wHealth = this.context.stores.get<HealthComponent>("health").get(wId);

    if (this.weaverMaterialsNode !== wNode) {
      this.weaverMaterialsNode = wNode;
      this.weaverMaterials = collectPBRMaterials(wNode);
    }
    const rig = getWeaverVisualRig(wNode);

    // Hit flash envelope: bright rim + light tint, never a full-body blowout.
    if (wCosmetic.hitFlashTimer !== undefined && wCosmetic.hitFlashTimer > 0) {
      this.weaverFlash = 1.0;
    } else {
      this.weaverFlash *= Math.exp(-dt * DRESSING_TUNING.HIT_FLASH_DECAY);
      if (this.weaverFlash < 0.002) this.weaverFlash = 0.0;
    }

    // Berserk: event-driven flag, backed by the live health ratio.
    const healthBerserk =
      !!wHealth && wHealth.max > 0 && wHealth.current < wHealth.max * WEAVER_AI_TUNING.BERSERK_HP_THRESHOLD;
    const berserkTarget = this.berserkFlag || healthBerserk ? 1.0 : 0.0;
    const blendRate =
      berserkTarget > this.berserkBlend ? DRESSING_TUNING.BERSERK_BLEND_IN : DRESSING_TUNING.BERSERK_BLEND_OUT;
    this.berserkBlend += (berserkTarget - this.berserkBlend) * (1.0 - Math.exp(-dt * blendRate));
    if (berserkTarget === 0 && this.berserkBlend < 0.01) this.berserkBlend = 0.0;
    const b = this.berserkBlend;
    const beat = 0.5 + 0.5 * Math.sin(this.visualClock * DRESSING_TUNING.BERSERK_PULSE_RATE);

    const emissive = VISUAL_JUICE_CONFIG.EMISSIVE;
    const pulse =
      emissive.WEAVER_EMISSIVE_PULSE_BASE +
      Math.sin(this.visualClock * 5.5) * emissive.WEAVER_EMISSIVE_PULSE_AMP;

    // Wind-up accent: ramps with the attack contract (dim early, hot at release) and
    // flashes through the follow-through snap. Calm patrol keeps dark chitin.
    if (rig) this.poseDriver.update(rig.pose, dt);
    const pose = rig ? rig.pose : null;
    const prog = pose ? pose.progress : wCosmetic.emissiveHue === TELEGRAPH_HEX ? 1.0 : 0.0;
    const tele = prog > 0 ? 0.3 + 0.7 * prog * prog : 0.0;
    const snap = pose ? Math.max(0, -pose.windup) : 0.0;
    const accentAmt = Math.min(1.25, tele + snap * 0.8);
    BABYLON.Color3.LerpToRef(WINDUP_LIME, WINDUP_BERSERK, b, this._accent);

    // Only non-wind-up state hues (dash magenta, shockwave red...) tint the chitin; the
    // lime/red wind-up hue is carried by eyes, hourglass and claws instead.
    const hue = wCosmetic.emissiveHue ?? "#121212";
    const isWindupHue = hue === TELEGRAPH_HEX || hue === BERSERK_WINDUP_HEX;
    const cachedColor = ColorCache.getColor(isWindupHue ? "#121212" : hue);
    const berserkColor = WEAVER_VISUAL_DRESSING.BERSERK_COLOR;
    const berserkChitin = b * 0.035 * (0.55 + 0.45 * beat);
    const accent = this._accent;

    const mats = this.weaverMaterials;
    for (let i = 0; i < mats.length; i++) {
      const pbrMat = mats[i];
      if (
        rig &&
        (pbrMat === rig.markingMaterial || pbrMat === rig.crackMaterial || pbrMat === rig.clawMaterial)
      ) {
        continue;
      }

      if (pbrMat.name === "weaverEyeMat") {
        this.dressWeaverEyes(pbrMat, accentAmt, b, beat);
      } else {
        let scale = emissive.WEAVER_EMISSIVE_SCALE * 0.42;
        if (pbrMat.name === "legMat") {
          scale *= 0.24;
        }
        // Faint charge tint on the abdomen shell while the spinneret winds up.
        const charge = pbrMat.name === "carapaceUpperMat" ? accentAmt * 0.06 : 0.0;
        pbrMat.emissiveColor.set(
          cachedColor.r * scale + pulse * 0.12 + berserkColor.r * berserkChitin + accent.r * charge,
          cachedColor.g * scale + berserkColor.g * berserkChitin + accent.g * charge,
          cachedColor.b * scale + berserkColor.b * berserkChitin + accent.b * charge
        );
      }

      if (wAI) {
        const shearPlugin = (
          pbrMat as BABYLON.PBRMaterial & { _shearPlugin?: SilkMaterialPlugin }
        )._shearPlugin;
        if (shearPlugin) {
          shearPlugin.shearIntensity = wAI.damageShearIntensity;
          shearPlugin.shearTime = wAI.damageShearTime;
        }
      }
    }

    if (rig) {
      BABYLON.Color3.LerpToRef(
        WEAVER_VISUAL_DRESSING.RIM_COLOR,
        berserkColor,
        b,
        this._scratchColor
      );
      const rimBoost = (1.0 + b * (0.15 + 0.45 * beat)) * (1.0 + 0.3 * Math.min(1, accentAmt));
      for (let i = 0; i < rig.rims.length; i++) {
        const binding = rig.rims[i];
        binding.plugin.rimColor.copyFrom(this._scratchColor);
        binding.plugin.rimIntensity = binding.baseIntensity * rimBoost;
        binding.plugin.flashAmount = this.weaverFlash;
      }

      const tA = Math.min(1, accentAmt);
      this.dressHourglass(rig, dt, prog, snap, tA, b, beat);

      // Claw tips: dim cold violet at rest, accent-hot while winding up.
      const clawCalm = WEAVER_VISUAL_DRESSING.CLAW_CALM;
      const clawHeat = 0.9 + 0.5 * beat;
      this._scratchColor.set(
        clawCalm.r + (berserkColor.r * clawHeat - clawCalm.r) * b,
        clawCalm.g + (berserkColor.g * clawHeat - clawCalm.g) * b,
        clawCalm.b + (berserkColor.b * clawHeat - clawCalm.b) * b
      );
      this._scratchColorB.set(accent.r * 1.5, accent.g * 1.5, accent.b * 1.5);
      BABYLON.Color3.LerpToRef(this._scratchColor, this._scratchColorB, tA, rig.clawMaterial.emissiveColor);

      const crackHeat = b * (1.25 + 1.5 * beat);
      rig.crackMaterial.emissiveColor.set(
        berserkColor.r * crackHeat,
        berserkColor.g * crackHeat,
        berserkColor.b * crackHeat
      );

      this.applyWeaverBerserkVisibility(b);
      if (b > 0.0) {
        rig.auraGlowMaterial.alpha = b * (0.26 + 0.2 * beat);
        const ringPhase = (this.visualClock * DRESSING_TUNING.BERSERK_RING_RATE) % 1.0;
        const ringScale = 0.72 + 0.6 * ringPhase;
        rig.auraRing.scaling.set(ringScale, ringScale, 1.0);
        const ringFade = 1.0 - ringPhase;
        rig.auraRingMaterial.alpha = b * 0.6 * ringFade * ringFade;
        const eyeScale = 1.0 + 0.28 * b;
        for (let i = 0; i < rig.eyes.length; i++) {
          rig.eyes[i].scaling.set(eyeScale, eyeScale, eyeScale);
        }
      }
    }

    this.applyWeaverBodyPose(wNode, pose, b);
  }

  /**
   * Body language: calm breathing on patrol, rear-up/aim/squash while winding up, a
   * snap-through lunge when the attack fires, a hunched twitchy crouch in berserk.
   * The abdomen pivots on its spinneret tip, so the tether anchor never drifts.
   */
  private applyWeaverBodyPose(
    wNode: BABYLON.AbstractMesh,
    pose: WeaverPoseState | null,
    berserk: number
  ): void {
    let parts = wNode.metadata?.cachedBodyParts as CachedBodyParts | undefined;
    if (!parts) {
      const abdomen = wNode.getChildren(
        (node) => node.name === "weaver_abdomen",
        false
      )[0] as BABYLON.TransformNode;
      const cephalothorax = wNode.getChildren(
        (node) => node.name === "weaver_cephalothorax",
        false
      )[0] as BABYLON.TransformNode;
      const head = wNode.getChildren(
        (node) => node.name === "weaver_head",
        false
      )[0] as BABYLON.TransformNode;

      parts = { abdomen, cephalothorax, head };
      if (!wNode.metadata) {
        wNode.metadata = {};
      }
      wNode.metadata.cachedBodyParts = parts;
    }

    const r = ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
    const clock = this.visualClock;
    const swayRate = 4.0 + 3.5 * berserk;
    const sway = Math.sin(clock * swayRate) * 0.008 * (1.0 + berserk);
    const bob = Math.cos(clock * (8.0 + 6.0 * berserk)) * 0.012;

    const w = pose ? pose.windup : 0.0;
    const wp = Math.max(0, w);
    const wn = Math.max(0, -w);
    const kind = pose ? pose.kind : "NONE";
    let aimLX = 0.0;
    let aimLY = -1.0;
    if (pose) {
      const q = wNode.rotationQuaternion;
      const roll = q ? 2.0 * Math.atan2(q.z, q.w) : wNode.rotation.z;
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      aimLX = pose.aimX * cr + pose.aimY * sr;
      aimLY = -pose.aimX * sr + pose.aimY * cr;
    }
    // Angle from straight down to the target (positive = target to the right).
    const aimAng = Math.max(-1.1, Math.min(1.1, Math.atan2(aimLX, -aimLY)));

    let abdTilt = 0.0;
    let abdSX = 1.0;
    let abdSY = 1.0;
    let thX = 0.0;
    let thY = 0.0;
    let thSX = 1.0;
    let thSY = 1.0;
    let headRot = 0.0;
    if (kind === "VOLLEY") {
      // Spinneret draws round to aim, abdomen swells; head/thorax rear up and back.
      abdTilt = aimAng * (0.42 * wp + 0.2 * wn);
      abdSX = 1.0 + 0.13 * wp - 0.08 * wn;
      abdSY = 1.0 - 0.12 * wp + 0.12 * wn;
      thX = (-aimLX * 0.05 * wp + aimLX * 0.07 * wn) * r;
      thY = (0.07 * wp - 0.05 * wn) * r;
      thSX = 1.0 + 0.06 * wp - 0.04 * wn;
      thSY = 1.0 - 0.07 * wp + 0.06 * wn;
      headRot = -aimAng * 0.12 * wp;
    } else if (kind === "STRIKE") {
      // Crouch and lean away from the larva, head locked on it; lunge through on release.
      abdTilt = aimAng * 0.24 * wp;
      abdSX = 1.0 + 0.08 * wp;
      abdSY = 1.0 - 0.08 * wp;
      thX = (-aimLX * 0.09 * wp + aimLX * 0.09 * wn) * r;
      thY = (-aimLY * 0.09 * wp + aimLY * 0.09 * wn) * r - 0.03 * r * wp;
      thSX = 1.0 + 0.1 * wp - 0.05 * wn;
      thSY = 1.0 - 0.12 * wp + 0.08 * wn;
      headRot = aimAng * 0.16 * wp;
    } else if (kind === "SHOCKWAVE") {
      // Gathered into a tight ball, then bursts outward.
      abdSX = 1.0 + 0.14 * wp - 0.1 * wn;
      abdSY = 1.0 - 0.14 * wp + 0.12 * wn;
      thSX = 1.0 + 0.1 * wp - 0.06 * wn;
      thSY = 1.0 - 0.1 * wp + 0.08 * wn;
      thY = -0.04 * r * wp;
    }
    const tremble = pose ? pose.tremble : 0.0;
    const jitter = tremble * 0.014 * r * Math.sin(clock * 61.0);
    const hunch = -0.035 * r * berserk;

    this.poseBodyPart(parts.abdomen, sway * 0.08, 0, bob * 0.55, abdTilt + sway * 0.3, abdSX, abdSY);
    this.poseBodyPart(
      parts.cephalothorax,
      thX + jitter,
      thY + hunch * 0.5,
      bob * 0.35,
      -sway * 0.12,
      thSX,
      thSY
    );
    this.poseBodyPart(
      parts.head,
      thX * 1.3 + jitter * 1.2,
      thY * 1.15 + hunch,
      bob * 0.45,
      headRot - sway * 0.28,
      thSX,
      thSY
    );
  }

  /**
   * The hourglass is the strongest wind-up tell: calm lavender at rest (a slow deep-red
   * heartbeat in berserk); while an attack winds up it turns acid lime (hot red-orange for
   * berserk attacks), glowing brighter and pulsing faster as telegraphProgress nears 1,
   * with a soft additive bloom over it, and flashes through the release snap.
   */
  private dressHourglass(
    rig: WeaverVisualRig,
    dt: number,
    prog: number,
    snap: number,
    tA: number,
    berserk: number,
    beat: number
  ): void {
    const T = DRESSING_TUNING;
    const p = Math.max(0, Math.min(1, prog));
    const rate = T.HOURGLASS_RATE_MIN + (T.HOURGLASS_RATE_MAX - T.HOURGLASS_RATE_MIN) * p * p;
    this.hourglassPhase = (this.hourglassPhase + dt * rate) % (Math.PI * 2);
    const pulse = 0.5 + 0.5 * Math.sin(this.hourglassPhase);

    // Rest colour: calm lavender, or a deep-red heartbeat in berserk (dimmer than the
    // attack tell, so a berserk wind-up still reads as a change).
    const calm = WEAVER_VISUAL_DRESSING.MARKING_CALM;
    const idle = HOURGLASS_BERSERK_IDLE;
    const idleHot = 0.85 + 0.55 * beat;
    this._scratchColorB.set(
      calm.r + (idle.r * idleHot - calm.r) * berserk,
      calm.g + (idle.g * idleHot - calm.g) * berserk,
      calm.b + (idle.b * idleHot - calm.b) * berserk
    );

    // Attack tell: lime -> red-orange with berserk, brighter + faster towards release.
    BABYLON.Color3.LerpToRef(WINDUP_LIME, HOURGLASS_BERSERK_ATTACK, berserk, this._hourglassAccent);
    const gain =
      T.HOURGLASS_GAIN_BASE +
      T.HOURGLASS_GAIN_RAMP * p +
      (T.HOURGLASS_PULSE_MIN + T.HOURGLASS_PULSE_RAMP * p) * pulse * (p > 0 ? 1 : 0) +
      T.HOURGLASS_SNAP_GAIN * Math.min(1, snap);
    const accent = this._hourglassAccent;
    this._scratchColor.set(accent.r * gain, accent.g * gain, accent.b * gain);
    BABYLON.Color3.LerpToRef(this._scratchColorB, this._scratchColor, tA, rig.markingMaterial.emissiveColor);

    // Additive bloom over the hourglass (hidden while calm).
    const glowAlpha =
      tA * (T.HOURGLASS_GLOW_BASE + T.HOURGLASS_GLOW_RAMP * p) * (0.65 + 0.35 * pulse) +
      Math.min(1, snap) * 0.35;
    const glowOn = glowAlpha > 0.01;
    if (rig.hourglassGlow.isEnabled(false) !== glowOn) rig.hourglassGlow.setEnabled(glowOn);
    if (glowOn) {
      rig.hourglassGlowMaterial.emissiveColor.copyFrom(accent);
      rig.hourglassGlowMaterial.alpha = Math.min(0.85, glowAlpha);
      const s = 0.9 + 0.3 * p + 0.12 * pulse * p;
      rig.hourglassGlow.scaling.set(s, s, 1.0);
    }
  }

  // ── Fauna ──────────────────────────────────────────────────────────────────
  /**
   * Berserk heat on the shared hazard materials (wall-bug serrations, spike-bug needles,
   * hazard contour and rims brighten so they never sink into a red wall) and the armed /
   * disarmed state of spiked health bugs.
   */
  private dressFauna(): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;
    if (this.faunaScene !== scene || !this.faunaHandles) {
      this.faunaScene = scene;
      this.faunaHandles = getFaunaDressingHandles(scene);
    }
    const h = this.faunaHandles;
    const V = FAUNA_VISUAL;
    const b = this.berserkBlend;
    const flicker =
      1.0 + b * 0.18 * Math.sin(this.visualClock * DRESSING_TUNING.FAUNA_BERSERK_FLICKER_RATE);

    this.lerpScaledTo(V.WALL_BUG_SERRATION, V.WALL_BUG_SERRATION_BERSERK, b, flicker, h.wallSerration.emissiveColor);
    this.lerpScaledTo(V.SPIKE_BUG_SPIKE, V.SPIKE_BUG_SPIKE_BERSERK, b, flicker, h.spikeBugSpike.emissiveColor);
    this.lerpScaledTo(V.HAZARD_CONTOUR, V.HAZARD_CONTOUR_BERSERK, b, 1.0, h.hazardContour.emissiveColor);
    h.wallRim.rimIntensity = V.WALL_BUG_RIM_INTENSITY * (1.0 + 0.45 * b);
    h.spikeBugRim.rimIntensity = V.SPIKE_BUG_RIM_INTENSITY * (1.0 + 0.9 * b);

    // Armed health bugs: thorns + warning ring pulse together (hot, fast: "don't touch").
    const warnPulse = 0.5 + 0.5 * Math.sin(this.visualClock * DRESSING_TUNING.HEALTH_WARN_PULSE_RATE);
    const spikeGain = 0.85 + 0.3 * warnPulse;
    h.hbSpike.emissiveColor.set(
      V.HEALTH_SPIKE.r * spikeGain,
      V.HEALTH_SPIKE.g * spikeGain,
      V.HEALTH_SPIKE.b * spikeGain
    );
    const bugs = this.context.stores.get<HealthBugComponent>("healthBug");
    if (bugs) bugs.forEach(this.dressHealthBug);
  }

  private applyHealthBugDressing(id: EntityId, bug: HealthBugComponent): void {
    const h = this.faunaHandles;
    if (!h || bug.variant === "NORMAL") return;
    const rig = getHealthBugVisualRig(this.context.visualQuery.getTransformNode(id));
    if (!rig) return;
    const armed = !bug.spikesDisarmed;
    // Disarmed: the bug is a plain pickup again (full green sac, bright PLUS, green glow).
    const sacMat = armed ? h.hbSplit : h.hbNectar;
    if (rig.sac.material !== sacMat) rig.sac.material = sacMat;
    const plusMat = armed ? h.hbPlusArmed : h.hbPlus;
    if (rig.plus.material !== plusMat) rig.plus.material = plusMat;
    const glowMat = armed ? h.hbGlowArmed : h.hbGlow;
    if (rig.glow.material !== glowMat) rig.glow.material = glowMat;
    if (armed && rig.warnRing) {
      const u = 0.5 + 0.5 * Math.sin(this.visualClock * DRESSING_TUNING.HEALTH_WARN_PULSE_RATE + rig.pulsePhase);
      const ringScale = 0.86 + 0.2 * u;
      rig.warnRing.scaling.set(ringScale, ringScale, 1.0);
      rig.warnRing.visibility = 0.4 + 0.6 * u;
    }
  }

  private lerpScaledTo(
    a: BABYLON.Color3,
    b: BABYLON.Color3,
    t: number,
    gain: number,
    out: BABYLON.Color3
  ): void {
    out.set(
      (a.r + (b.r - a.r) * t) * gain,
      (a.g + (b.g - a.g) * t) * gain,
      (a.b + (b.b - a.b) * t) * gain
    );
  }

  private dressWeaverEyes(
    eyeMat: BABYLON.PBRMaterial,
    accentAmt: number,
    berserk: number,
    beat: number
  ): void {
    const calm = WEAVER_VISUAL_DRESSING.EYE_CALM;
    const tA = Math.min(1, accentAmt);
    const accent = this._accent;
    this._scratchColorB.set(
      calm.r * 1.15 + (accent.r * 1.7 - calm.r * 1.15) * tA,
      calm.g * 1.15 + (accent.g * 1.7 - calm.g * 1.15) * tA,
      calm.b * 1.15 + (accent.b * 1.7 - calm.b * 1.15) * tA
    );
    const hot = 2.2 + 1.4 * beat;
    const berserkColor = WEAVER_VISUAL_DRESSING.BERSERK_COLOR;
    this._scratchColor.set(berserkColor.r * hot, berserkColor.g * hot, berserkColor.b * hot);
    // The wind-up accent still wins over berserk on the eyes so the tell stays readable.
    const mix = berserk * (1.0 - 0.65 * tA);
    BABYLON.Color3.LerpToRef(this._scratchColorB, this._scratchColor, mix, eyeMat.emissiveColor);
  }

  private applyWeaverBerserkVisibility(blend: number): void {
    const wNode = this.context.visualQuery.getTransformNode(this.context.refs.weaver);
    const rig = getWeaverVisualRig(wNode);
    if (!rig) return;
    const visible = blend > 0.01;
    for (let i = 0; i < rig.cracks.length; i++) {
      if (rig.cracks[i].isEnabled(false) !== visible) rig.cracks[i].setEnabled(visible);
    }
    if (rig.auraGlow.isEnabled(false) !== visible) rig.auraGlow.setEnabled(visible);
    if (rig.auraRing.isEnabled(false) !== visible) rig.auraRing.setEnabled(visible);
    if (!visible) {
      for (let i = 0; i < rig.eyes.length; i++) {
        const eye = rig.eyes[i];
        if (eye.scaling.x !== 1.0) eye.scaling.set(1.0, 1.0, 1.0);
      }
    }
  }

  private poseBodyPart(
    node: BABYLON.Node | null | undefined,
    dx: number,
    dy: number,
    dz: number,
    rotZ: number,
    scaleX: number,
    scaleY: number
  ): void {
    if (!(node instanceof BABYLON.TransformNode)) return;

    let meta = node.metadata as {
      baseX?: number;
      baseY?: number;
      baseZ?: number;
    } | null;

    if (!meta || meta.baseX === undefined || meta.baseY === undefined || meta.baseZ === undefined) {
      meta = {
        ...(meta ?? {}),
        baseX: node.position.x,
        baseY: node.position.y,
        baseZ: node.position.z
      };
      node.metadata = meta;
    }

    const baseX = meta.baseX ?? node.position.x;
    const baseY = meta.baseY ?? node.position.y;
    const baseZ = meta.baseZ ?? node.position.z;

    node.position.set(baseX + dx, baseY + dy, baseZ + dz);
    node.rotation.z = rotZ;
    node.scaling.set(scaleX, scaleY, 1.0);
  }
}
