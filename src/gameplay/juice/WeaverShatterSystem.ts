import { ISystem } from "../../contracts/ISystem";
import { SystemPhase } from "../../contracts/SystemPhase";
import { SystemContext } from "../../core/engine/SystemContext";
import { GameEvent } from "../../core/events/GameEvents";
import {
  ARENA_CONFIG,
  VISUAL_JUICE_CONFIG,
  POST_PROCESSING_PRESETS
} from "../../core/engine/ArenaConfig";
import * as BABYLON from "@babylonjs/core";
import { GlowSpriteBatch } from "./GlowSpriteBatch";
import { GlowRings } from "./GlowRings";
import { vrand } from "./VisualRandom";

interface ActiveDebris {
  mesh: BABYLON.Mesh;
  body: BABYLON.PhysicsBody | null;
  velocity: BABYLON.Vector3;
  angularVelocity: BABYLON.Vector3;
  lifeRemaining: number;
  hot: boolean;
}

interface Ember {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  hot: number;
  seed: number;
}

/** Death-shatter tuning (sim seconds / metres). Bounded: 28 shards, 90 embers, 1 draw for FX. */
const SHATTER_SPEED_MIN = 24.0;
const SHATTER_SPEED_MAX = 54.0;
const SHATTER_DRAG = 2.0;
const SHATTER_GRAVITY = -26.0;
const SHATTER_SPAWN_SPREAD = 1.25;
const EMBER_COUNT = 90;
const FLASH_LIFE = 0.55;
const RAY_COUNT = 12;
const RING_LIFE = 0.7;
const SHARD_COOL_TIME = 2.2;
/** Berserk danger accent #ff3b1f and white-gold core. */
const CHITIN_GLOW = { r: 1.0, g: 0.231, b: 0.122 };
const CORE_GLOW = { r: 1.0, g: 0.82, b: 0.5 };

interface PrebuiltDebris {
  mesh: BABYLON.Mesh;
  centroid: BABYLON.Vector3;
  outward: BABYLON.Vector3;
  initialScale: BABYLON.Vector3;
  speedMult: number;
  lifeMult: number;
}

export class WeaverShatterSystem implements ISystem {
  readonly phase = SystemPhase.RenderSync;

  private activeDebrisList: ActiveDebris[] = [];
  private pooledDebris: PrebuiltDebris[] = [];
  private debrisMat: BABYLON.PBRMaterial | null = null;
  private hotShardMat: BABYLON.PBRMaterial | null = null;
  private chitinShardMat: BABYLON.PBRMaterial | null = null;
  private unsubscribes: (() => void)[] = [];

  private fxDots: GlowSpriteBatch | null = null;
  private fxRings: GlowRings | null = null;
  private hasShattered = false;
  private embers: Ember[] = [];
  private blastX = 0;
  private blastY = 0;
  private blastAge = -1;
  private readonly rayAngles = new Float32Array(RAY_COUNT);
  private readonly rayLengths = new Float32Array(RAY_COUNT);

  constructor(private context: SystemContext) {}

  public init(): void {
    const scene = this.context.visualQuery.getScene();
    if (!scene) return;

    this.debrisMat = new BABYLON.PBRMaterial("debrisMat", scene);
    this.debrisMat.albedoColor = new BABYLON.Color3(0.1, 0.1, 0.15);
    this.debrisMat.emissiveColor = new BABYLON.Color3(0.9, 0.1, 0.1);
    this.debrisMat.emissiveIntensity = 3.5;
    this.debrisMat.metallic = 0.8;
    this.debrisMat.roughness = 0.4;

    // Molten core splinters: white-gold, self-lit.
    this.hotShardMat = new BABYLON.PBRMaterial("shatterHotShardMat", scene);
    this.hotShardMat.albedoColor = new BABYLON.Color3(0.9, 0.75, 0.5);
    this.hotShardMat.emissiveColor = new BABYLON.Color3(1.0, 0.68, 0.3);
    this.hotShardMat.emissiveIntensity = 1.5;
    this.hotShardMat.metallic = 0.2;
    this.hotShardMat.roughness = 0.5;
    this.hotShardMat.backFaceCulling = false;

    // Carapace plates: dark lacquered chitin whose cracked faces still burn danger red-orange.
    this.chitinShardMat = new BABYLON.PBRMaterial("shatterChitinShardMat", scene);
    this.chitinShardMat.albedoColor = new BABYLON.Color3(0.08, 0.04, 0.1);
    this.chitinShardMat.emissiveColor = new BABYLON.Color3(CHITIN_GLOW.r, CHITIN_GLOW.g, CHITIN_GLOW.b);
    this.chitinShardMat.emissiveIntensity = 2.2;
    this.chitinShardMat.metallic = 0.7;
    this.chitinShardMat.roughness = 0.3;
    this.chitinShardMat.backFaceCulling = false;

    this.fxDots = new GlowSpriteBatch("shatterGlow", scene, 220, "dot", true);
    this.fxRings = new GlowRings("shatterRing", scene, 2);
    for (let i = 0; i < EMBER_COUNT; i++) {
      this.embers.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        age: 0,
        life: 1,
        size: 0.3,
        hot: 0,
        seed: vrand() * 10
      });
    }

    this.prebuildDebrisPool(scene);

    this.unsubscribes.push(
      this.context.broker.subscribe(GameEvent.WEAVER_DIED, () => {
        const weaverNode = this.context.visualQuery.getTransformNode(this.context.refs.weaver);
        if (weaverNode && !this.hasShattered) {
          this.hasShattered = true;
          this.spawnDeathDebris(weaverNode.position);
          weaverNode.setEnabled(false);
        }
      })
    );

    this.unsubscribes.push(
      this.context.broker.subscribe(GameEvent.GAME_RESET, () => {
        this.hasShattered = false;
        this.clearDebris();
        const weaverNode = this.context.visualQuery.getTransformNode(this.context.refs.weaver);
        if (weaverNode) {
          weaverNode.setEnabled(true);
        }
      })
    );
  }

  private prebuildDebrisPool(scene: BABYLON.Scene): void {
    const radius = ARENA_CONFIG.ENTITY.WEAVER_RADIUS;
    const proxyShell = BABYLON.MeshBuilder.CreateIcoSphere(
      "shellProxy",
      { radius: radius * 1.05, subdivisions: 0 },
      scene
    );

    const positions = proxyShell.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    if (positions) {
      const rLimit = radius * 1.05;
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i];
        const y = positions[i + 1];
        const z = positions[i + 2];
        if (y < 0) {
          const r_sphere = Math.sqrt(Math.max(0, rLimit * rLimit - y * y));
          if (r_sphere > 0.001) {
            const r_cone = rLimit * (1.0 + y / rLimit);
            const scaleFactor = r_cone / r_sphere;
            positions[i] = x * scaleFactor;
            positions[i + 2] = z * scaleFactor;
          } else {
            positions[i] = 0;
            positions[i + 2] = 0;
          }
        }
      }
      proxyShell.setVerticesData(BABYLON.VertexBuffer.PositionKind, positions);
    }
    const shellPos = proxyShell.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    const shellInd = proxyShell.getIndices();

    if (shellPos && shellInd) {
      for (let i = 0; i < shellInd.length; i += 3) {
        const i1 = shellInd[i],
          i2 = shellInd[i + 1],
          i3 = shellInd[i + 2];
        const p1 = new BABYLON.Vector3(
          shellPos[i1 * 3],
          shellPos[i1 * 3 + 1],
          shellPos[i1 * 3 + 2]
        );
        const p2 = new BABYLON.Vector3(
          shellPos[i2 * 3],
          shellPos[i2 * 3 + 1],
          shellPos[i2 * 3 + 2]
        );
        const p3 = new BABYLON.Vector3(
          shellPos[i3 * 3],
          shellPos[i3 * 3 + 1],
          shellPos[i3 * 3 + 2]
        );
        const centroid = p1
          .add(p2)
          .add(p3)
          .scale(1 / 3);
        const outward = centroid.clone().normalize();

        const customMesh = new BABYLON.Mesh("shard_pooled_" + i, scene);
        const vertexData = new BABYLON.VertexData();
        vertexData.positions = [
          p1.x - centroid.x,
          p1.y - centroid.y,
          p1.z - centroid.z,
          p2.x - centroid.x,
          p2.y - centroid.y,
          p2.z - centroid.z,
          p3.x - centroid.x,
          p3.y - centroid.y,
          p3.z - centroid.z
        ];
        vertexData.indices = [0, 1, 2];

        vertexData.applyToMesh(customMesh);
        customMesh.convertToFlatShadedMesh();
        customMesh.setEnabled(false);

        this.pooledDebris.push({
          mesh: customMesh,
          centroid,
          outward,
          initialScale: new BABYLON.Vector3(1.0, 1.0, 1.0),
          speedMult: 1.5,
          lifeMult: 0.8 + vrand() * 0.4
        });
      }
    }
    proxyShell.dispose();

    const coreRadius = ARENA_CONFIG.ENTITY.WEAVER_RADIUS * 0.75;
    const directions = [
      [-1, -1, -1],
      [1, -1, -1],
      [-1, 1, -1],
      [1, 1, -1],
      [-1, -1, 1],
      [1, -1, 1],
      [-1, 1, 1],
      [1, 1, 1]
    ];

    for (let b = 0; b < directions.length; b++) {
      const dirX = directions[b][0];
      const dirY = directions[b][1];
      const dirZ = directions[b][2];

      const v0 = new BABYLON.Vector3(0, 0, 0);
      const v1 = new BABYLON.Vector3(dirX * coreRadius, 0, 0);
      const v2 = new BABYLON.Vector3(0, dirY * coreRadius, 0);
      const v3 = new BABYLON.Vector3(0, 0, dirZ * coreRadius);

      const centroid = v0
        .add(v1)
        .add(v2)
        .add(v3)
        .scale(1 / 4);
      const outward = centroid.clone().normalize();

      const localV0 = v0.subtract(centroid);
      const localV1 = v1.subtract(centroid);
      const localV2 = v2.subtract(centroid);
      const localV3 = v3.subtract(centroid);

      const localPositions = [
        localV0.x,
        localV0.y,
        localV0.z,
        localV1.x,
        localV1.y,
        localV1.z,
        localV2.x,
        localV2.y,
        localV2.z,
        localV3.x,
        localV3.y,
        localV3.z
      ];

      const vertices = [localV0, localV1, localV2, localV3];
      const faces = [
        [0, 1, 2],
        [0, 2, 3],
        [0, 3, 1],
        [1, 3, 2]
      ];

      const localIndices: number[] = [];
      const localCentroid = localV0
        .add(localV1)
        .add(localV2)
        .add(localV3)
        .scale(1 / 4);

      for (let f = 0; f < faces.length; f++) {
        const idxA = faces[f][0];
        const idxB = faces[f][1];
        const idxC = faces[f][2];
        const a = vertices[idxA];
        const b = vertices[idxB];
        const c = vertices[idxC];

        const ab = b.subtract(a);
        const ac = c.subtract(a);
        const faceNormal = BABYLON.Vector3.Cross(ab, ac).normalize();

        const faceCenter = a
          .add(b)
          .add(c)
          .scale(1 / 3);
        const toFace = faceCenter.subtract(localCentroid);

        if (BABYLON.Vector3.Dot(faceNormal, toFace) < 0) {
          localIndices.push(idxA, idxC, idxB);
        } else {
          localIndices.push(idxA, idxB, idxC);
        }
      }

      const customMesh = new BABYLON.Mesh("core_shard_pooled_" + b, scene);
      const vertexData = new BABYLON.VertexData();
      vertexData.positions = localPositions;
      vertexData.indices = localIndices;

      const computedNormals: number[] = [];
      BABYLON.VertexData.ComputeNormals(localPositions, localIndices, computedNormals);
      vertexData.normals = computedNormals;
      vertexData.applyToMesh(customMesh);
      customMesh.convertToFlatShadedMesh();
      customMesh.setEnabled(false);

      this.pooledDebris.push({
        mesh: customMesh,
        centroid,
        outward,
        initialScale: new BABYLON.Vector3(1.0, 1.0, 1.0),
        speedMult: 0.8,
        lifeMult: 0.9 + vrand() * 0.3
      });
    }
  }

  private spawnDeathDebris(pos: BABYLON.Vector3): void {
    const config = VISUAL_JUICE_CONFIG.PARTICLES.DEBRIS;
    const wallLimit = ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X;
    // Keep the blast centre inside the shaft so the spectacle never hides in a wall.
    const cx = Math.max(-wallLimit + 5.0, Math.min(wallLimit - 5.0, pos.x));
    const cy = pos.y;
    this.activeDebrisList = [];

    this.pooledDebris.forEach((p) => {
      const isCore = p.mesh.name.includes("core_shard");
      const hot = isCore;
      p.mesh.rotationQuaternion = null;
      p.mesh.rotation.set(
        vrand() * Math.PI * 2,
        vrand() * Math.PI * 2,
        vrand() * Math.PI * 2
      );

      p.mesh.position.set(
        cx + p.centroid.x * SHATTER_SPAWN_SPREAD + p.outward.x * 0.35,
        cy + p.centroid.y * SHATTER_SPAWN_SPREAD + p.outward.y * 0.35,
        pos.z + p.centroid.z * 0.4 - 1.2
      );
      p.mesh.material = hot ? this.hotShardMat : this.chitinShardMat;
      p.mesh.scaling.copyFrom(p.initialScale);
      p.mesh.setEnabled(true);

      this.context.visualRegistration.registerShadowCaster(p.mesh);

      // Fling mostly in the gameplay plane so shards cross the shaft instead of the camera.
      let ox = p.outward.x;
      let oy = p.outward.y;
      const ol = Math.sqrt(ox * ox + oy * oy);
      if (ol < 0.2) {
        const a = vrand() * Math.PI * 2;
        ox = Math.cos(a);
        oy = Math.sin(a);
      } else {
        ox /= ol;
        oy /= ol;
      }
      const speed =
        (SHATTER_SPEED_MIN + vrand() * (SHATTER_SPEED_MAX - SHATTER_SPEED_MIN)) *
        (isCore ? 0.75 : 1.0);
      const vx = ox * speed + (vrand() - 0.5) * 6.0;
      const vy = oy * speed + (vrand() - 0.5) * 6.0 + 6.0;
      const vz = (vrand() - 0.5) * 1.5;

      this.activeDebrisList.push({
        mesh: p.mesh,
        body: null,
        velocity: new BABYLON.Vector3(vx, vy, vz),
        angularVelocity: new BABYLON.Vector3(
          (vrand() - 0.5) * config.ANGULAR_MAX,
          (vrand() - 0.5) * config.ANGULAR_MAX,
          (vrand() - 0.5) * config.ANGULAR_MAX
        ),
        lifeRemaining: config.LIFE * p.lifeMult,
        hot
      });
    });

    // Flash, god-rays, shock rings and embers.
    this.blastX = cx;
    this.blastY = cy;
    this.blastAge = 0;
    for (let i = 0; i < RAY_COUNT; i++) {
      this.rayAngles[i] = (i / RAY_COUNT) * Math.PI * 2 + (vrand() - 0.5) * 0.35;
      this.rayLengths[i] = 9 + vrand() * 9;
    }
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      const a = vrand() * Math.PI * 2;
      const speed = 5 + vrand() * 34;
      const r0 = vrand() * 3.5;
      e.active = true;
      e.x = cx + Math.cos(a) * r0;
      e.y = cy + Math.sin(a) * r0;
      e.vx = Math.cos(a) * speed;
      e.vy = Math.sin(a) * speed + 3;
      e.age = 0;
      e.life = 1.6 + vrand() * 2.4;
      e.size = 0.22 + vrand() * 0.42;
      e.hot = vrand();
    }
    if (this.hotShardMat) this.hotShardMat.emissiveIntensity = 1.5;
    if (this.chitinShardMat) this.chitinShardMat.emissiveIntensity = 2.2;
  }

  public update(dt: number): void {
    this.updateBlast(dt);
    const config = VISUAL_JUICE_CONFIG.PARTICLES.DEBRIS;
    const wallLimit = ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X;
    const playerNode = this.context.visualQuery.getTransformNode(this.context.refs.player);

    const scene = this.context.visualQuery.getScene();
    const defaultCameraY = POST_PROCESSING_PRESETS.CAMERA.DEFAULT_TARGET.y;
    const cameraYOffset =
      scene && scene.activeCamera ? scene.activeCamera.position.y - defaultCameraY : 0.0;
    const disposeThreshold = -16.0 + cameraYOffset;

    for (let i = this.activeDebrisList.length - 1; i >= 0; i--) {
      const d = this.activeDebrisList[i];
      d.lifeRemaining -= dt;

      if (d.lifeRemaining <= 0 || d.mesh.position.y < disposeThreshold) {
        d.mesh.setEnabled(false);
        this.activeDebrisList.splice(i, 1);
      } else {
        if (d.lifeRemaining < config.SCALE_DECAY_TIME) {
          const ratio = d.lifeRemaining / config.SCALE_DECAY_TIME;
          d.mesh.scaling.set(ratio, ratio, ratio);
        }

        d.velocity.y += SHATTER_GRAVITY * dt;

        const debrisDrag = Math.exp(-SHATTER_DRAG * dt);
        d.velocity.x *= debrisDrag;
        d.velocity.y *= debrisDrag;
        d.velocity.z *= debrisDrag;

        d.mesh.position.x += d.velocity.x * dt;
        d.mesh.position.y += d.velocity.y * dt;
        d.mesh.position.z += d.velocity.z * dt;

        d.mesh.rotation.x += d.angularVelocity.x * dt;
        d.mesh.rotation.y += d.angularVelocity.y * dt;
        d.mesh.rotation.z += d.angularVelocity.z * dt;

        if (d.mesh.position.x < -wallLimit) {
          d.mesh.position.x = -wallLimit;
          d.velocity.x *= -0.65;
          d.angularVelocity.y += (vrand() - 0.5) * 6.0;
        } else if (d.mesh.position.x > wallLimit) {
          d.mesh.position.x = wallLimit;
          d.velocity.x *= -0.65;
          d.angularVelocity.y += (vrand() - 0.5) * 6.0;
        }

        if (playerNode) {
          const dx = d.mesh.position.x - playerNode.position.x;
          const dy = d.mesh.position.y - playerNode.position.y;
          const distSq = dx * dx + dy * dy;
          const pRadius = ARENA_CONFIG.ENTITY.PLAYER_RADIUS + 0.45;
          if (distSq < pRadius * pRadius) {
            const dist = Math.sqrt(distSq);
            if (dist < 0.001) {
              continue;
            }
            const nx = dx / dist;
            const ny = dy / dist;
            d.mesh.position.x = playerNode.position.x + nx * pRadius;
            d.mesh.position.y = playerNode.position.y + ny * pRadius;
            const dot = d.velocity.x * nx + d.velocity.y * ny;
            if (dot < 0) {
              d.velocity.x -= dot * nx * 1.5;
              d.velocity.y -= dot * ny * 1.5;
              d.velocity.x += nx * 4.0;
              d.velocity.y += ny * 4.0;
            }
          }
        }

        for (let j = i - 1; j >= 0; j--) {
          const d2 = this.activeDebrisList[j];
          if (d2.body) continue;
          const dx = d2.mesh.position.x - d.mesh.position.x;
          const dy = d2.mesh.position.y - d.mesh.position.y;
          const distSq = dx * dx + dy * dy;

          const isPyramid1 = d.mesh.name.includes("core_shard");
          const isPyramid2 = d2.mesh.name.includes("core_shard");
          const r1 = isPyramid1 ? 0.6 : 0.16;
          const r2 = isPyramid2 ? 0.6 : 0.16;
          const minDist = r1 + r2;

          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq);
            if (dist < 0.001) {
              continue;
            }
            const nx = dx / dist;
            const ny = dy / dist;

            const overlap = minDist - dist;
            d.mesh.position.x -= nx * overlap * 0.5;
            d.mesh.position.y -= ny * overlap * 0.5;
            d2.mesh.position.x += nx * overlap * 0.5;
            d2.mesh.position.y += ny * overlap * 0.5;

            const kx = d.velocity.x - d2.velocity.x;
            const ky = d.velocity.y - d2.velocity.y;
            const p = kx * nx + ky * ny;
            if (p > 0) {
              d.velocity.x -= nx * p * 0.8;
              d.velocity.y -= ny * p * 0.8;
              d2.velocity.x += nx * p * 0.8;
              d2.velocity.y += ny * p * 0.8;

              d.angularVelocity.z += (vrand() - 0.5) * 3.0;
              d2.angularVelocity.z += (vrand() - 0.5) * 3.0;
            }
          }
        }
      }
    }
  }

  private updateBlast(dt: number): void {
    if (this.blastAge >= 0) {
      this.blastAge += dt;
      const cool = Math.max(0, 1 - this.blastAge / SHARD_COOL_TIME);
      if (this.hotShardMat) this.hotShardMat.emissiveIntensity = 0.6 + 0.9 * cool;
      if (this.chitinShardMat) this.chitinShardMat.emissiveIntensity = 0.5 + 1.7 * cool;
    }
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      if (!e.active) continue;
      e.age += dt;
      if (e.age >= e.life) {
        e.active = false;
        continue;
      }
      const damp = Math.exp(-2.6 * dt);
      e.vx *= damp;
      e.vy = e.vy * damp + (1.2 - e.hot * 2.0) * dt;
      // Gentle curl so the embers drift like sparks in rising air.
      e.vx += Math.sin(e.age * 3.0 + e.seed) * 2.0 * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    }
  }

  /** Additive flash, god-rays, shock rings, shard glows and embers (one draw per batch). */
  public render(): void {
    const dots = this.fxDots;
    const rings = this.fxRings;
    if (!dots || !rings) return;
    dots.begin();
    rings.begin();

    if (this.blastAge >= 0) {
      const a = this.blastAge;
      const z = -1.5;
      if (a < FLASH_LIFE) {
        const t = a / FLASH_LIFE;
        const k = (1 - t) * (1 - t);
        // Bright but bounded: a white-gold core that never swallows the shards around it.
        const coreSize = 9 - 5 * t;
        dots.push(this.blastX, this.blastY, z, 0, coreSize, coreSize, 2.2 * k, 1.8 * k, 1.1 * k);
        const bloom = 20 - 4 * t;
        dots.push(this.blastX, this.blastY, z + 0.1, 0, bloom, bloom, 0.6 * k, 0.16 * k, 0.08 * k);
        for (let i = 0; i < RAY_COUNT; i++) {
          const ang = this.rayAngles[i];
          const len = this.rayLengths[i] * (0.55 + 0.45 * Math.min(1, t * 3));
          const rx = this.blastX + Math.cos(ang) * len * 0.5;
          const ry = this.blastY + Math.sin(ang) * len * 0.5;
          const rk = k * (i % 2 === 0 ? 1.4 : 0.9);
          dots.push(rx, ry, z, ang, len, 0.55 + 0.4 * (1 - t), 1.7 * rk, 1.1 * rk, 0.5 * rk);
        }
      }
      if (a < RING_LIFE) {
        const t = a / RING_LIFE;
        const ease = 1 - (1 - t) * (1 - t) * (1 - t);
        const fade = (1 - t) * (1 - t);
        const r1 = 3 + 14 * ease;
        rings.pushRing(this.blastX, this.blastY, z, r1, 0.75 * (1 - 0.5 * t), 1.7 * fade, 1.05 * fade, 0.45 * fade);
        const r2 = 2 + 9 * ease;
        rings.pushRing(this.blastX, this.blastY, z, r2, 0.45 * (1 - 0.5 * t), 1.5 * fade, 0.25 * fade, 0.12 * fade);
      }
      if (a > FLASH_LIFE && a > RING_LIFE && a > 6) this.blastAge = -1;
    }

    // Glow riding each shard so it reads as burning debris, streaked by its speed.
    const cool = this.blastAge >= 0 ? Math.max(0.25, 1 - this.blastAge / SHARD_COOL_TIME) : 0.25;
    for (let i = 0; i < this.activeDebrisList.length; i++) {
      const d = this.activeDebrisList[i];
      const p = d.mesh.position;
      const vx = d.velocity.x;
      const vy = d.velocity.y;
      const speed = Math.sqrt(vx * vx + vy * vy);
      const ang = Math.atan2(vy, vx);
      const scale = d.mesh.scaling.x;
      const len = 1.6 + speed * 0.09;
      const c = d.hot ? CORE_GLOW : CHITIN_GLOW;
      const k = (d.hot ? 1.5 : 1.1) * cool * scale;
      dots.push(p.x - Math.cos(ang) * len * 0.35, p.y - Math.sin(ang) * len * 0.35, -1.4, ang, len, 1.3, c.r * k, c.g * k, c.b * k);
    }

    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      if (!e.active) continue;
      const t = e.age / e.life;
      const flicker = 0.75 + 0.25 * Math.sin(e.age * 23.0 + e.seed * 7.0);
      const k = (1 - t) * flicker;
      const r = (1.6 + e.hot * 0.9) * k;
      const g = (0.45 + e.hot * 1.2) * k;
      const b = (0.18 + e.hot * 0.6) * k;
      const speed = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
      dots.push(e.x, e.y, -1.3, Math.atan2(e.vy, e.vx), e.size + speed * 0.03, e.size, r, g, b);
    }

    dots.end();
    rings.end();
  }

  private clearDebris(): void {
    this.pooledDebris.forEach((p) => {
      p.mesh.setEnabled(false);
      p.mesh.scaling.copyFrom(p.initialScale);
    });
    this.activeDebrisList = [];
    for (let i = 0; i < this.embers.length; i++) this.embers[i].active = false;
    this.blastAge = -1;
    if (this.fxDots) this.fxDots.clear();
    if (this.fxRings) this.fxRings.clear();
  }

  public dispose(): void {
    this.unsubscribes.forEach((unsub) => unsub());
    this.unsubscribes = [];
    this.clearDebris();
    this.pooledDebris.forEach((p) => {
      p.mesh.dispose();
    });
    this.pooledDebris = [];
    if (this.debrisMat) {
      this.debrisMat.dispose();
      this.debrisMat = null;
    }
    if (this.hotShardMat) {
      this.hotShardMat.dispose();
      this.hotShardMat = null;
    }
    if (this.chitinShardMat) {
      this.chitinShardMat.dispose();
      this.chitinShardMat = null;
    }
    if (this.fxDots) {
      this.fxDots.dispose();
      this.fxDots = null;
    }
    if (this.fxRings) {
      this.fxRings.dispose();
      this.fxRings = null;
    }
    this.embers = [];
  }
}
