import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import { SystemContext } from "../../core/engine/SystemContext";
import { ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import {
  WallBugComponent,
  ActorCosmeticComponent,
  KinematicVelocityComponent,
  WeaverAIComponent
} from "../../core/ecs/Components";
import {
  getWeaverVisualRig,
  WeaverLegMeta,
  WeaverPoseState
} from "../mesh/WeaverVisualFactory";
import * as BABYLON from "@babylonjs/core";

interface CachedWeaverLeg {
  root: BABYLON.TransformNode;
  coxa: BABYLON.TransformNode;
  tibia: BABYLON.TransformNode;
  foot: BABYLON.TransformNode;
  meta: WeaverLegMeta;
}

interface CachedWallBugLeg {
  side: number;
  index: number;
  joint: BABYLON.TransformNode;
  coxa: BABYLON.TransformNode | null;
  tibiaJoint: BABYLON.TransformNode | null;
}

/** Visual-only leg tuning (ArenaConfig is read, never edited). */
const LEG_TUNING = {
  /** Visible shaft wall face: the larva's centre clamps at WALL_LIMIT_X, its skin touches here. */
  WALL_LINE: ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X + ARENA_CONFIG.ENTITY.PLAYER_RADIUS,
  /** Joint-centre margin so knobs/claws (not just the bone axis) stay inside the wall. */
  WALL_SKIN: 0.32,
  FLOOR_Y: ARENA_CONFIG.VERTICAL.FLOOR_Y,
  /** No visible ceiling in the shaft: only stop legs at absurd heights. */
  CEILING_Y: ARENA_CONFIG.VERTICAL.CEILING_Y + 8.0,
  CLAMP_ITERATIONS: 3,
  /** Wall bug: horizontal leg reach (coxa) limits when bridging to a wall. */
  WALL_BUG_COXA_REST: 0.7,
  WALL_BUG_COXA_MAX: 2.4,
  WALL_BUG_SIDE_OFFSET: 0.45,
  WALL_BUG_TIBIA_REACH: 0.42
} as const;

const weaverLegCache = new WeakMap<BABYLON.TransformNode, CachedWeaverLeg[]>();
const wallBugLegCache = new WeakMap<BABYLON.TransformNode, CachedWallBugLeg[]>();

export class LegJointAnimationSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;

  private gaitClock = 0.0;
  private gaitAmp = 0.12;
  private gaitFreq = 8.0;
  private gaitTuck = 0.0;

  private readonly _meshWorldInv = new BABYLON.Matrix();
  private readonly _ik = { coxaZ: 0, tibiaZ: 0, footZ: 0 };
  private readonly _joints = new Float32Array(6);

  constructor(private context: SystemContext) {}

  public update(dt: number): void {
    const weaverCosmetics = this.context.stores.get<ActorCosmeticComponent>("cosmetic");
    const velocityStore = this.context.stores.get<KinematicVelocityComponent>("velocity");
    const aiStore = this.context.stores.get<WeaverAIComponent>("weaverAI");

    const firstCosmetic = weaverCosmetics.get(this.context.refs.weaver);

    if (firstCosmetic) {
      const gaitFreqVal = firstCosmetic.gaitFrequency ?? 8.0;
      const gaitAmpVal = firstCosmetic.gaitAmplitude ?? 0.12;
      const gaitTuckVal = firstCosmetic.gaitTuck ?? 0.0;
      const wVel = velocityStore.get(this.context.refs.weaver);
      const ai = aiStore.get(this.context.refs.weaver);

      const velX = wVel ? wVel.x : 0.0;
      const velY = wVel ? wVel.y : 0.0;
      const scrollSpeed = this.context.runtime.currentScrollSpeed;

      const relX = velX;
      const relY = velY + scrollSpeed;
      const relativeSpeed = Math.sqrt(relX * relX + relY * relY);

      const TRACTION_RATIO = 0.135;

      let dynamicFreq = 0.0;
      if (gaitFreqVal > 0.0) {
        dynamicFreq = gaitFreqVal;
      } else if (gaitAmpVal > 0.001) {
        dynamicFreq = (relativeSpeed * TRACTION_RATIO) / gaitAmpVal;
      }

      // Berserk: a visibly faster, scrabbling gait (body language, not just colour).
      const rig = getWeaverVisualRig(this.context.visualQuery.getTransformNode(this.context.refs.weaver));
      const berserk = rig ? rig.pose.berserk : 0.0;
      dynamicFreq *= 1.0 + 0.55 * berserk;

      if (ai && ai.state === "DEFEATED") {
        dynamicFreq = 0.0;
      }

      const blend = 1.0 - Math.exp(-dt * 8.0);
      this.gaitAmp += (gaitAmpVal - this.gaitAmp) * blend;
      this.gaitFreq += (dynamicFreq - this.gaitFreq) * blend;
      this.gaitTuck += (gaitTuckVal - this.gaitTuck) * blend;
    }

    this.gaitClock = (this.gaitClock + dt * this.gaitFreq) % (Math.PI * 2.0);
  }

  public render(): void {
    this.dressWeaverLegs();
    this.dressWallBugLegs();
  }

  // ── Weaver ─────────────────────────────────────────────────────────────────

  private getWeaverLegs(mesh: BABYLON.AbstractMesh): CachedWeaverLeg[] {
    let legs = weaverLegCache.get(mesh);
    if (legs) return legs;
    legs = [];
    const roots = mesh.getChildren((n) => n.name.startsWith("leg_root_"), true);
    for (let i = 0; i < roots.length; i++) {
      const root = roots[i] as BABYLON.TransformNode;
      const meta = root.metadata as WeaverLegMeta | null;
      if (!meta || !meta.restFootLocal) continue;
      const coxa = root.getChildren((c) => c.name.startsWith("coxa_"), true)[0] as
        | BABYLON.TransformNode
        | undefined;
      const tibia = coxa?.getChildren((c) => c.name.startsWith("tibia_"), true)[0] as
        | BABYLON.TransformNode
        | undefined;
      const foot = tibia?.getChildren(
        (c) => c.name.startsWith("foot_") && !c.name.startsWith("foot_claw_"),
        true
      )[0] as BABYLON.TransformNode | undefined;
      if (coxa && tibia && foot) legs.push({ root, coxa, tibia, foot, meta });
    }
    weaverLegCache.set(mesh, legs);
    return legs;
  }

  /**
   * In-plane 3-bone leg: femur + (tibia, curled tarsus) treated as a rigid second bone.
   * Target is relative to the hip, in the hip's (unrotated) local frame.
   */
  private solveLeg(
    tx: number,
    ty: number,
    femur: number,
    tibia: number,
    tarsus: number,
    curl: number,
    sideSign: number
  ): void {
    const footZ = -sideSign * curl;
    const cx = -tarsus * Math.sin(footZ);
    const cy = tibia + tarsus * Math.cos(footZ);
    const lEff = Math.sqrt(cx * cx + cy * cy);
    const phi = Math.atan2(-cx, cy);

    const minD = Math.abs(femur - lEff) + 0.01;
    const maxD = femur + lEff - 0.01;
    const d = Math.max(minD, Math.min(maxD, Math.sqrt(tx * tx + ty * ty)));
    const angleT = Math.atan2(-tx, ty);

    const cosB = (femur * femur + d * d - lEff * lEff) / (2 * femur * d);
    const b = Math.acos(Math.max(-1, Math.min(1, cosB)));
    const cosG = (femur * femur + lEff * lEff - d * d) / (2 * femur * lEff);
    const g = Math.acos(Math.max(-1, Math.min(1, cosG)));

    let chordRel: number;
    if (sideSign > 0) {
      this._ik.coxaZ = angleT + b;
      chordRel = -(Math.PI - g);
    } else {
      this._ik.coxaZ = angleT - b;
      chordRel = Math.PI - g;
    }
    this._ik.tibiaZ = chordRel - phi;
    this._ik.footZ = footZ;

    // Knee, ankle, claw tip (hip-relative) for wall clamping.
    const a1 = this._ik.coxaZ;
    const a2 = a1 + this._ik.tibiaZ;
    const a3 = a2 + footZ;
    const kx = -femur * Math.sin(a1);
    const ky = femur * Math.cos(a1);
    const ax = kx - tibia * Math.sin(a2);
    const ay = ky + tibia * Math.cos(a2);
    const j = this._joints;
    j[0] = kx;
    j[1] = ky;
    j[2] = ax;
    j[3] = ay;
    j[4] = ax - tarsus * Math.sin(a3);
    j[5] = ay + tarsus * Math.cos(a3);
  }

  private dressWeaverLegs(): void {
    const wNode = this.context.visualQuery.getTransformNode(this.context.refs.weaver);
    if (!(wNode instanceof BABYLON.AbstractMesh) || !wNode.isEnabled()) return;
    const legs = this.getWeaverLegs(wNode);
    if (legs.length === 0) return;
    const rig = getWeaverVisualRig(wNode);
    const pose: WeaverPoseState | null = rig ? rig.pose : null;

    const world = wNode.computeWorldMatrix(true);
    world.invertToRef(this._meshWorldInv);
    const m = world.m;
    const inv = this._meshWorldInv.m;

    // Weaver roll (pure Z rotation): bring world-space aim/thrust into mesh-local space.
    const q = wNode.rotationQuaternion;
    const roll = q ? 2.0 * Math.atan2(q.z, q.w) : wNode.rotation.z;
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);

    const radius = ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
    const w = pose ? pose.windup : 0;
    const wp = Math.max(0, w);
    const wn = Math.max(0, -w);
    const kind = pose ? pose.kind : "NONE";
    const berserk = pose ? pose.berserk : 0;
    const tremble = pose ? pose.tremble : 0;
    const thrust = pose ? pose.thrust : 0;
    const defeated = pose ? pose.defeated : 0;
    const clock = pose ? pose.clock : 0;
    const aimLX = pose ? pose.aimX * cr + pose.aimY * sr : 0;
    const aimLY = pose ? -pose.aimX * sr + pose.aimY * cr : -1;
    const thrLX = pose ? pose.thrustDirX * cr + pose.thrustDirY * sr : 0;
    const thrLY = pose ? -pose.thrustDirX * sr + pose.thrustDirY * cr : -1;

    const wallLine = LEG_TUNING.WALL_LINE - LEG_TUNING.WALL_SKIN;

    for (let li = 0; li < legs.length; li++) {
      const leg = legs[li];
      const meta = leg.meta;
      const s = meta.sideSign;
      const i = meta.index;
      const hipX = meta.hipLocal.x;
      const hipY = meta.hipLocal.y;
      const hipZ = meta.basePositionZ;

      // ── Gait (diagonal pairs) ──
      const diagonalOffset = (i + (s > 0 ? 0 : 1)) % 2 === 0 ? 0 : Math.PI;
      const phase = this.gaitClock + diagonalOffset + i * 0.18;
      const sweep = Math.sin(phase) * this.gaitAmp * 1.5;
      const lift = (1.0 - Math.cos(phase)) * 0.5 * this.gaitAmp * 1.2;
      const gaitDamp = 1.0 - 0.7 * Math.min(1, wp + defeated);

      let tx = meta.restFootLocal.x;
      let ty = meta.restFootLocal.y;
      let pull = this.gaitTuck * 0.2;
      let curl = meta.curl;

      // ── Attack wind-up / follow-through ──
      let out = 0;
      let up = 0;
      let aimReach = 0;
      if (kind === "VOLLEY") {
        // Rear up: front legs raised high and spread, rear legs brace; slam on release.
        if (i === 0) {
          out += 0.14 * wp - 0.05 * wn;
          up += 0.7 * wp - 0.45 * wn;
          curl += 0.45 * wp;
        } else if (i === 1) {
          out += 0.16 * wp;
          up += 0.32 * wp - 0.2 * wn;
          curl += 0.2 * wp;
        } else if (i === 2) {
          out += 0.12 * wp;
          up += -0.1 * wp + 0.06 * wn;
        } else {
          out += 0.06 * wp;
          up += -0.24 * wp + 0.1 * wn;
        }
      } else if (kind === "STRIKE") {
        // Cocked for a lunge: legs drawn in (knees high), front claws aimed at the larva.
        pull += 0.3 * wp - 0.22 * wn;
        curl += 0.6 * wp;
        if (i === 0) aimReach = 0.8 * wp;
        else if (i === 1) up += 0.14 * wp;
        else up -= 0.14 * wp;
      } else if (kind === "SHOCKWAVE") {
        // Coiled: every leg lifted and drawn in, then flung wide by the blast.
        pull += 0.24 * wp - 0.34 * wn;
        up += 0.42 * wp - 0.14 * wn;
        curl += 0.35 * wp;
      }

      // ── Berserk threat display + twitching ──
      if (berserk > 0) {
        if (i === 0) {
          up += 0.24 * berserk;
          out += 0.08 * berserk;
        } else if (i === 1) {
          up += 0.08 * berserk;
        }
        const tw = 0.05 * berserk;
        out += Math.sin(clock * 13.7 + i * 2.1 + s * 1.3) * Math.sin(clock * 7.3 + i) * tw;
        up += Math.sin(clock * 11.3 + i * 1.7 - s) * Math.sin(clock * 5.9 + i * 0.7) * tw;
      }
      if (tremble > 0) {
        const tj = 0.03 * tremble;
        out += Math.sin(clock * 57.0 + i * 1.7 + s) * tj;
        up += Math.sin(clock * 49.0 + i * 2.3 - s) * tj;
      }

      tx += (sweep * 4.4 + s * out * radius) * gaitDamp + s * out * radius * (1 - gaitDamp);
      ty += lift * 4.4 * gaitDamp + up * radius;

      if (aimReach > 0) {
        // Both front claws point at the target, splayed into a V.
        const ax = hipX + aimLX * 1.3 * radius + s * 0.28 * radius;
        const ay = hipY + aimLY * 1.3 * radius + 0.1 * radius;
        tx += (ax - tx) * aimReach;
        ty += (ay - ty) * aimReach;
      }

      // ── Dash thrust: legs stream behind the lunge, front pair reaches ahead ──
      if (thrust > 0) {
        const k = (i === 0 ? 0.3 : -0.5) * radius * thrust;
        tx += thrLX * k;
        ty += thrLY * k;
        pull += 0.15 * thrust;
      }

      // ── Death curl ──
      if (defeated > 0) {
        const cxT = hipX + s * 0.35 * radius;
        const cyT = hipY - 0.3 * radius;
        const k = 0.85 * defeated;
        tx += (cxT - tx) * k;
        ty += (cyT - ty) * k;
        curl += 1.1 * defeated;
      }

      if (pull !== 0) {
        const f = Math.max(0.35, 1.0 - pull);
        tx = hipX + (tx - hipX) * f;
        ty = hipY + (ty - hipY) * f;
      }

      // ── Floor / ceiling clamp on the claw target (world space) ──
      const wy = tx * m[1] + ty * m[5] + hipZ * m[9] + m[13];
      let dyWorld = 0;
      if (wy < LEG_TUNING.FLOOR_Y) dyWorld = LEG_TUNING.FLOOR_Y - wy;
      else if (wy > LEG_TUNING.CEILING_Y) dyWorld = LEG_TUNING.CEILING_Y - wy;
      if (dyWorld !== 0) {
        tx += dyWorld * inv[4];
        ty += dyWorld * inv[5];
      }

      // ── IK + wall clamp on every joint (knee, ankle, claw) ──
      for (let iter = 0; iter < LEG_TUNING.CLAMP_ITERATIONS; iter++) {
        this.solveLeg(tx - hipX, ty - hipY, meta.femurLength, meta.tibiaLength, meta.tarsusLength, curl, s);
        let maxX = -Infinity;
        let minX = Infinity;
        for (let p = 0; p < 6; p += 2) {
          const lx = hipX + this._joints[p];
          const ly = hipY + this._joints[p + 1];
          const wx = lx * m[0] + ly * m[4] + hipZ * m[8] + m[12];
          if (wx > maxX) maxX = wx;
          if (wx < minX) minX = wx;
        }
        let shift = 0;
        if (maxX > wallLine) shift = -(maxX - wallLine);
        else if (minX < -wallLine) shift = -wallLine - minX;
        if (shift === 0) break;
        // Shift the target inward (slight over-correction converges in 2-3 passes).
        tx += shift * 1.1 * inv[0];
        ty += shift * 1.1 * inv[1];
      }

      leg.root.rotation.set(0, 0, 0);
      leg.root.position.z = hipZ;
      leg.coxa.rotation.set(0, 0, this._ik.coxaZ);
      leg.tibia.rotation.set(0, 0, this._ik.tibiaZ);
      leg.foot.rotation.set(0, 0, this._ik.footZ);
    }
  }

  // ── Wall bugs: grip the wall they cling to ──────────────────────────────────

  private getWallBugLegs(node: BABYLON.TransformNode): CachedWallBugLeg[] {
    let legs = wallBugLegCache.get(node);
    if (legs) return legs;
    legs = [];
    const children = node.getChildren();
    for (let c = 0; c < children.length; c++) {
      const child = children[c];
      const isLeft = child.name.startsWith("leg_joint_left");
      const isRight = child.name.startsWith("leg_joint_right");
      if (!isLeft && !isRight) continue;
      const joint = child as BABYLON.TransformNode;
      const index = parseInt(child.name.substring(child.name.lastIndexOf("_") + 1), 10) || 0;
      let coxa: BABYLON.TransformNode | null = null;
      let tibiaJoint: BABYLON.TransformNode | null = null;
      const sub = joint.getChildren();
      for (let k = 0; k < sub.length; k++) {
        if (sub[k].name.startsWith("coxa")) coxa = sub[k] as BABYLON.TransformNode;
        if (sub[k].name.startsWith("tibia_joint")) tibiaJoint = sub[k] as BABYLON.TransformNode;
      }
      legs.push({ side: isLeft ? -1 : 1, index, joint, coxa, tibiaJoint });
    }
    wallBugLegCache.set(node, legs);
    return legs;
  }

  private dressWallBugLegs(): void {
    const bugStore = this.context.stores.get<WallBugComponent>("wallBug");
    const T = LEG_TUNING;
    for (const [id, bug] of bugStore.entries()) {
      const node = this.context.visualQuery.getTransformNode(id);
      if (!node) continue;
      const legs = this.getWallBugLegs(node);
      const bugPhase = bug.gaitPhase;

      // The wall this bug clings to: the nearer shaft wall.
      const wallSide = bug.x >= 0 ? 1 : -1;
      const gap = T.WALL_LINE - Math.abs(bug.x) - T.WALL_BUG_SIDE_OFFSET - T.WALL_BUG_TIBIA_REACH;
      const canGrip = gap <= T.WALL_BUG_COXA_MAX;
      const reach = Math.max(T.WALL_BUG_COXA_REST, Math.min(T.WALL_BUG_COXA_MAX, gap));

      for (let l = 0; l < legs.length; l++) {
        const leg = legs[l];
        const s = leg.side;
        const wave = bugPhase + leg.index * 1.5;
        let coxaLen: number = T.WALL_BUG_COXA_REST;
        let jointZ: number;
        let tibiaZ: number;
        if (canGrip && s === wallSide) {
          // Wall-side legs bridge to the wall face and plant their claws on it.
          coxaLen = reach;
          jointZ = -s * Math.sin(wave) * 0.08;
          tibiaZ = s * (0.62 + Math.cos(wave) * 0.1);
        } else if (canGrip) {
          // Open-side legs fold tight against the body (the bug hugs the wall).
          jointZ = -s * (0.95 + Math.sin(wave) * 0.06);
          tibiaZ = -s * 1.9;
        } else {
          // Free-hanging: the original scuttle.
          jointZ = -s * Math.sin(wave) * 0.22;
          tibiaZ = -s * (Math.PI / 4 + Math.cos(wave) * 0.32);
        }
        leg.joint.rotation.z = jointZ;
        if (leg.coxa) {
          leg.coxa.scaling.y = coxaLen / T.WALL_BUG_COXA_REST;
          leg.coxa.position.x = s * coxaLen * 0.5;
        }
        if (leg.tibiaJoint) {
          leg.tibiaJoint.position.x = s * coxaLen;
          leg.tibiaJoint.rotation.z = tibiaZ;
        }
      }
    }
  }
}
