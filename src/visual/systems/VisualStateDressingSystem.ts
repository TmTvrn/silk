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
  HealthComponent,
  WeaverAIComponent,
  TransformComponent,
  TraversalStateComponent
} from "../../core/ecs/Components";
import { getPlayerLarvaRig, PLAYER_LARVA_VISUAL } from "../mesh/PlayerSilkVisualFactory";
import { getWeaverVisualRig, WEAVER_VISUAL_DRESSING } from "../mesh/WeaverVisualFactory";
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
  BERSERK_RING_RATE: 0.85
} as const;

const TELEGRAPH_HEX = "#dffe00";

export class VisualStateDressingSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;

  private currentEmissiveColor = new BABYLON.Color3(0.05, 0.15, 0.05);
  private readonly _targetEmissiveColor = new BABYLON.Color3();
  private readonly _scratchColor = new BABYLON.Color3();
  private readonly _scratchColorB = new BABYLON.Color3();

  private visualClock = 0.0;

  private readonly _weaverTargetQuat = new BABYLON.Quaternion();
  private readonly _rollQuat = new BABYLON.Quaternion();

  private playerFlash = 0.0;
  private weaverFlash = 0.0;
  private berserkFlag = false;
  private berserkBlend = 0.0;

  private weaverMaterialsNode: BABYLON.AbstractMesh | null = null;
  private weaverMaterials: BABYLON.PBRMaterial[] = [];

  private readonly _tracker = new SubscriptionTracker();

  constructor(private context: SystemContext) {}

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
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.berserkFlag = false;
        this.berserkBlend = 0.0;
        this.weaverFlash = 0.0;
        this.playerFlash = 0.0;
        this.applyWeaverBerserkVisibility(0.0);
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

  public render(): void {}

  private updateAestheticDressing(dt: number): void {
    this.dressPlayer(dt);
    this.dressWeaver(dt);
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

    if (pNode.metadata && pNode.metadata.trailMesh) {
      const trailMat = pNode.metadata.trailMesh.material as BABYLON.StandardMaterial;
      const targetAlpha = pTrav && pTrav.state === "LAUNCHING" ? 0.85 : 0.0;
      trailMat.alpha += (targetAlpha - trailMat.alpha) * (1.0 - Math.exp(-dt * 15.0));
    }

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
    const er = (base.r + this.currentEmissiveColor.r * tintScale) * bodyDim;
    const eg = (base.g + this.currentEmissiveColor.g * tintScale) * bodyDim;
    const eb = (base.b + this.currentEmissiveColor.b * tintScale) * bodyDim;
    rig.bodyMaterial.emissiveColor.set(er, eg, eb);
    rig.headMaterial.emissiveColor.set(er, eg, eb);

    const rimIntensity =
      PLAYER_LARVA_VISUAL.RIM_INTENSITY * (trapped ? DRESSING_TUNING.PLAYER_TRAPPED_RIM : 1.0);
    for (let i = 0; i < rig.rimPlugins.length; i++) {
      const plugin = rig.rimPlugins[i];
      plugin.rimIntensity = rimIntensity;
      plugin.flashAmount = this.playerFlash;
    }

    // Halo: soft cyan-white presence, violet while cocooned, flares on hit.
    const haloColor = trapped ? PLAYER_LARVA_VISUAL.COCOON_SHELL_COLOR : PLAYER_LARVA_VISUAL.HALO_COLOR;
    BABYLON.Color3.LerpToRef(
      haloColor,
      PLAYER_LARVA_VISUAL.HIT_FLASH_COLOR,
      this.playerFlash * 0.8,
      rig.haloMaterial.emissiveColor
    );
    rig.haloMaterial.alpha =
      PLAYER_LARVA_VISUAL.HALO_ALPHA * (trapped ? 1.3 : 1.0) + this.playerFlash * 0.3;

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

    const isYellowTelegraph = wCosmetic.emissiveHue === TELEGRAPH_HEX;
    const cachedColor = ColorCache.getColor(wCosmetic.emissiveHue ?? "#121212");
    const darkColor = ColorCache.getColor("#121212");
    const berserkColor = WEAVER_VISUAL_DRESSING.BERSERK_COLOR;
    const berserkChitin = b * 0.035 * (0.55 + 0.45 * beat);

    const mats = this.weaverMaterials;
    for (let i = 0; i < mats.length; i++) {
      const pbrMat = mats[i];
      if (rig && (pbrMat === rig.markingMaterial || pbrMat === rig.crackMaterial)) continue;

      if (pbrMat.name === "weaverEyeMat") {
        this.dressWeaverEyes(pbrMat, isYellowTelegraph, b, beat);
      } else {
        let matColor = cachedColor;
        let scale = emissive.WEAVER_EMISSIVE_SCALE * 0.42;
        if (isYellowTelegraph && (pbrMat.name === "carapaceMat" || pbrMat.name === "legMat")) {
          matColor = darkColor;
        }
        if (pbrMat.name === "legMat") {
          scale *= 0.24;
        }
        pbrMat.emissiveColor.set(
          matColor.r * scale + pulse * 0.12 + berserkColor.r * berserkChitin,
          matColor.g * scale + berserkColor.g * berserkChitin,
          matColor.b * scale + berserkColor.b * berserkChitin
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
      const rimBoost = 1.0 + b * (0.15 + 0.45 * beat);
      for (let i = 0; i < rig.rims.length; i++) {
        const binding = rig.rims[i];
        binding.plugin.rimColor.copyFrom(this._scratchColor);
        binding.plugin.rimIntensity = binding.baseIntensity * rimBoost;
        binding.plugin.flashAmount = this.weaverFlash;
      }

      // Hourglass marking: calm lavender → lime on telegraph → blazing red-orange in berserk.
      const calm = WEAVER_VISUAL_DRESSING.MARKING_CALM;
      if (isYellowTelegraph) {
        const lime = ColorCache.getColor(TELEGRAPH_HEX);
        this._scratchColorB.set(lime.r * 0.9, lime.g * 0.9, lime.b * 0.9);
      } else {
        this._scratchColorB.copyFrom(calm);
      }
      const hot = 1.5 + 1.1 * beat;
      this._scratchColor.set(berserkColor.r * hot, berserkColor.g * hot, berserkColor.b * hot);
      BABYLON.Color3.LerpToRef(this._scratchColorB, this._scratchColor, b, rig.markingMaterial.emissiveColor);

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

    const bodySway = Math.sin(this.visualClock * 4.0) * 0.05 * 0.16;
    const bodyBob = Math.cos(this.visualClock * 8.0) * 1.5 * 0.008;

    this.animateBodyPart(parts.abdomen, bodySway, bodyBob * 0.55, 0.55);
    this.animateBodyPart(parts.cephalothorax, -bodySway * 0.45, bodyBob * 0.35, 0.28);
    this.animateBodyPart(parts.head, -bodySway * 0.7, bodyBob * 0.45, 0.4);
  }

  private dressWeaverEyes(
    eyeMat: BABYLON.PBRMaterial,
    isYellowTelegraph: boolean,
    berserk: number,
    beat: number
  ): void {
    const calm = WEAVER_VISUAL_DRESSING.EYE_CALM;
    if (isYellowTelegraph) {
      const lime = ColorCache.getColor(TELEGRAPH_HEX);
      this._scratchColorB.set(lime.r * 1.6, lime.g * 1.6, lime.b * 1.6);
    } else {
      this._scratchColorB.set(calm.r * 1.15, calm.g * 1.15, calm.b * 1.15);
    }
    const hot = 2.2 + 1.4 * beat;
    const berserkColor = WEAVER_VISUAL_DRESSING.BERSERK_COLOR;
    this._scratchColor.set(berserkColor.r * hot, berserkColor.g * hot, berserkColor.b * hot);
    // Telegraph lime still wins over berserk on the eyes so the wind-up stays readable.
    const mix = isYellowTelegraph ? berserk * 0.35 : berserk;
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

  private animateBodyPart(
    node: BABYLON.Node | null | undefined,
    sway: number,
    bobZ: number,
    rotationScale: number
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

    node.position.x = baseX + sway * 0.08;
    node.position.y = baseY + Math.abs(sway) * 0.035;
    node.position.z = baseZ + bobZ;
    node.rotation.z = sway * rotationScale;
  }
}
