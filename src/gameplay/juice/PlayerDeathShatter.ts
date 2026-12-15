import * as BABYLON from "@babylonjs/core";
import { ARENA_CONFIG } from "../../core/engine/ArenaConfig";
import { PLAYER_LARVA_VISUAL } from "../../visual/mesh/PlayerSilkVisualFactory";
import { GlowSpriteBatch } from "./GlowSpriteBatch";
import { GlowRibbon } from "./GlowRibbon";
import { GlowRings } from "./GlowRings";
import { vrand } from "./VisualRandom";

/**
 * Larva death: the hero cracks into four pearl segments (head with its eyes, two body
 * sections, tail) that tumble apart while silk fibres stretch between them and unravel, the
 * severed tether end whips away from the head, and a small cold burst rings OUTSIDE the
 * pieces so it never hides them.
 *
 * The original larva is hidden (never disposed: the characters track owns it) and restored on
 * reset. The pieces are built once at init in the larva's own proportions and drawn in the
 * hero's rendering group, so no burst can cover them. Everything plays on its own clock so the
 * break reads clearly while the rest of the sim hangs in slow motion.
 *
 * Bounded: 4 pieces (+2 eyes, 1 bead), one overlay sprite batch (96), one ribbon, one ring.
 */

interface LarvaPiece {
  root: BABYLON.Mesh;
  /** Centre in the larva's local frame (head up), before the death scale. */
  localY: number;
  /** Fracture ends in the piece's local frame (top / bottom), for the silk fibres. */
  topY: number;
  bottomY: number;
  hasTop: boolean;
  hasBottom: boolean;
  /** Local-frame launch direction and speed. */
  dirX: number;
  dirY: number;
  speed: number;
  spin: number;
  vx: number;
  vy: number;
  wz: number;
  wx: number;
  wy: number;
}

interface Fibre {
  /** Piece indices: from the bottom end of `a` to the top end of `b`. */
  a: number;
  b: number;
  bend: number;
  phase: number;
  snapAt: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  cold: number;
}

/** Break-up playback rate (fraction of real time) while the death cinematic slows the sim. */
const DEATH_RATE = 0.7;
/** Pieces read a touch larger than the living larva so the break is legible at 720x1280. */
const DEATH_SCALE = 1.45;
const PIECE_DRAG = 2.6;
const PIECE_GRAVITY = -7.0;
const POP = 0.3;
const SPARK_COUNT = 22;
const MOTE_COUNT = 14;
const FIBRE_POINTS = 10;
const WISP_POINTS = 7;
const TETHER_POINTS = 14;
const TETHER_LENGTH = 3.6;
const RIBBON_CAPACITY = 240;
const SILK = { r: 1.45, g: 1.4, b: 1.95 };
const FRONT_Z = -0.9;

export class PlayerDeathShatter {
  private pieces: LarvaPiece[] = [];
  private fibres: Fibre[] = [];
  private sparks: Spark[] = [];
  private motes: Spark[] = [];
  private materials: BABYLON.Material[] = [];
  private glow: GlowSpriteBatch | null = null;
  private ribbon: GlowRibbon | null = null;
  private rings: GlowRings | null = null;
  private hiddenNode: BABYLON.TransformNode | null = null;
  private active = false;
  private age = 0;
  private originX = 0;
  private originY = 0;
  /** Orientation of the larva at death (rotation about the view axis). */
  private baseAngle = 0;
  /** Severed tether: unit direction back toward the Weaver, and whip side. */
  private tetherDirX = 0;
  private tetherDirY = 1;
  private whipSide = 1;
  private readonly _v = new BABYLON.Vector3();
  private readonly _pa = new BABYLON.Vector3();
  private readonly _pb = new BABYLON.Vector3();
  private readonly _q = new BABYLON.Quaternion();
  private readonly _q2 = new BABYLON.Quaternion();
  private readonly _scale = new BABYLON.Vector3();
  private readonly _pos = new BABYLON.Vector3();
  private readonly _rot = new BABYLON.Quaternion();

  public init(scene: BABYLON.Scene): void {
    const S = PLAYER_LARVA_VISUAL.SCALE;
    const R = ARENA_CONFIG.ENTITY.PLAYER_RADIUS * S;
    const H = ARENA_CONFIG.ENTITY.PLAYER_HEIGHT * S;

    // Pearl body with a crisp cyan-white rim (the hero's own look), self-lit so the pieces
    // stay the brightest thing in the frame even under the death-red lighting.
    const pearl = new BABYLON.StandardMaterial("larvaDeathPearlMat", scene);
    pearl.diffuseColor = new BABYLON.Color3(0.42, 0.4, 0.37);
    pearl.specularColor = new BABYLON.Color3(0.32, 0.34, 0.38);
    pearl.specularPower = 42;
    pearl.emissiveColor = new BABYLON.Color3(1, 1, 1);
    pearl.emissiveFresnelParameters = new BABYLON.FresnelParameters({
      bias: 0.04,
      power: 2.4,
      leftColor: new BABYLON.Color3(0.62, 0.98, 1.0),
      rightColor: new BABYLON.Color3(0.5, 0.48, 0.44)
    });
    const eyeMat = new BABYLON.StandardMaterial("larvaDeathEyeMat", scene);
    eyeMat.diffuseColor = new BABYLON.Color3(0.02, 0.02, 0.03);
    eyeMat.specularColor = new BABYLON.Color3(0.7, 0.75, 0.85);
    eyeMat.specularPower = 80;
    const silkMat = new BABYLON.StandardMaterial("larvaDeathSilkMat", scene);
    silkMat.disableLighting = true;
    silkMat.diffuseColor.set(0, 0, 0);
    silkMat.specularColor.set(0, 0, 0);
    silkMat.emissiveColor = new BABYLON.Color3(0.92, 0.97, 1.0);
    this.materials.push(pearl, eyeMat, silkMat);

    // Same proportions as the living larva (PlayerSilkVisualFactory).
    const headR = R * 0.84;
    const headY = H / 2 - headR * 0.92;
    const bodyTop = headY - headR * 0.9;
    const bodyBottom = -H / 2 + R * 0.32;
    const profile = [0.94, 1.0, 0.98, 0.9, 0.76, 0.58, 0.4];
    const spacing = (bodyTop - bodyBottom) / (profile.length - 1);
    const segY = (i: number) => bodyTop - spacing * i;

    // Head (with its two dark eyes and spinneret bead): the most recognisable piece.
    const head = BABYLON.MeshBuilder.CreateSphere(
      "larvaDeath_head",
      { diameterX: headR * 2.0, diameterY: headR * 1.86, diameterZ: headR * 1.9, segments: 16 },
      scene
    );
    head.material = pearl;
    for (let side = -1; side <= 1; side += 2) {
      const eye = BABYLON.MeshBuilder.CreateSphere(
        `larvaDeath_eye_${side < 0 ? "l" : "r"}`,
        { diameterX: headR * 0.46, diameterY: headR * 0.66, diameterZ: headR * 0.3, segments: 8 },
        scene
      );
      eye.position.set(side * headR * 0.4, -headR * 0.06, -headR * 0.84);
      eye.rotation.z = side * 0.12;
      eye.material = eyeMat;
      eye.parent = head;
    }
    const bead = BABYLON.MeshBuilder.CreateSphere("larvaDeath_bead", { diameter: headR * 0.34, segments: 6 }, scene);
    bead.position.set(0, headR * 0.88, 0);
    bead.material = silkMat;
    bead.parent = head;
    this.addPiece(head, headY, headR * 0.9, -headR * 0.86, false, true, -0.3, 1.0, 8.5, 4.5);

    // Body sections: [0,1], [2,3] and the tail [4,5,6].
    const groups = [
      [0, 1],
      [2, 3],
      [4, 5, 6]
    ];
    const launch = [
      { x: -1.0, y: 0.35, speed: 6.8, spin: -5.5 },
      { x: 1.0, y: -0.2, speed: 6.6, spin: 6.0 },
      { x: -0.25, y: -1.0, speed: 7.6, spin: -7.0 }
    ];
    for (let g = 0; g < groups.length; g++) {
      const idx = groups[g];
      const top = segY(idx[0]);
      const bottom = segY(idx[idx.length - 1]);
      const centre = (top + bottom) * 0.5;
      const parts: BABYLON.Mesh[] = [];
      let topR = 0;
      let bottomR = 0;
      for (let k = 0; k < idx.length; k++) {
        const r = R * profile[idx[k]];
        if (k === 0) topR = r;
        if (k === idx.length - 1) bottomR = r;
        const seg = BABYLON.MeshBuilder.CreateSphere(
          `larvaDeath_seg_${idx[k]}`,
          { diameterX: r * 2.0, diameterY: Math.max(spacing * 1.6, r * 0.9), diameterZ: r * 1.84, segments: 12 },
          scene
        );
        seg.position.set(0, segY(idx[k]) - centre, 0);
        parts.push(seg);
      }
      const merged = BABYLON.Mesh.MergeMeshes(parts, true, true) ?? parts[0];
      merged.name = `larvaDeath_body_${g}`;
      merged.material = pearl;
      // Silk seam rings between the segments of a section.
      for (let k = 0; k < idx.length - 1; k++) {
        const jr = R * Math.min(profile[idx[k]], profile[idx[k + 1]]) * 0.98;
        const seam = BABYLON.MeshBuilder.CreateTorus(
          `larvaDeath_seam_${idx[k]}`,
          { diameter: jr * 2.0, thickness: R * 0.07, tessellation: 16 },
          scene
        );
        seam.position.set(0, segY(idx[k]) - spacing * 0.5 - centre, 0);
        seam.scaling.z = 0.92;
        seam.material = silkMat;
        seam.parent = merged;
      }
      const l = launch[g];
      this.addPiece(
        merged,
        centre,
        top - centre + topR * 0.2,
        bottom - centre - bottomR * 0.25,
        true,
        g < groups.length - 1,
        l.x,
        l.y,
        l.speed,
        l.spin
      );
    }

    for (let i = 0; i < this.pieces.length; i++) {
      const root = this.pieces[i].root;
      root.rotationQuaternion = new BABYLON.Quaternion();
      root.scaling.setAll(DEATH_SCALE);
      const meshes = [root, ...root.getChildMeshes(false)];
      for (let k = 0; k < meshes.length; k++) {
        meshes[k].isPickable = false;
        meshes[k].receiveShadows = false;
        meshes[k].renderingGroupId = PLAYER_LARVA_VISUAL.RENDER_GROUP;
      }
      root.setEnabled(false);
    }

    // Two fibres per break (head|upper, upper|mid, mid|tail), snapping at different moments.
    for (let i = 0; i < this.pieces.length - 1; i++) {
      for (let f = 0; f < 2; f++) {
        this.fibres.push({ a: i, b: i + 1, bend: f === 0 ? 1 : -0.6, phase: vrand() * 6, snapAt: 0 });
      }
    }
    for (let i = 0; i < SPARK_COUNT; i++) this.sparks.push({ x: 0, y: 0, vx: 0, vy: 0, life: 1, size: 0.2, cold: 0 });
    for (let i = 0; i < MOTE_COUNT; i++) this.motes.push({ x: 0, y: 0, vx: 0, vy: 0, life: 1, size: 0.1, cold: 0 });

    this.glow = new GlowSpriteBatch("larvaDeathGlow", scene, 96, "dot", true);
    this.ribbon = new GlowRibbon("larvaDeathSilk", scene, RIBBON_CAPACITY, 7.0);
    this.rings = new GlowRings("larvaDeathRing", scene, 1);
  }

  private addPiece(
    root: BABYLON.Mesh,
    localY: number,
    topY: number,
    bottomY: number,
    hasTop: boolean,
    hasBottom: boolean,
    dirX: number,
    dirY: number,
    speed: number,
    spin: number
  ): void {
    const l = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
    this.pieces.push({
      root,
      localY,
      topY,
      bottomY,
      hasTop,
      hasBottom,
      dirX: dirX / l,
      dirY: dirY / l,
      speed,
      spin,
      vx: 0,
      vy: 0,
      wz: 0,
      wx: 0,
      wy: 0
    });
  }

  public get isActive(): boolean {
    return this.active;
  }

  /** Crack the larva open where it stands. `towardX/Y` points back along the severed tether. */
  public trigger(playerNode: BABYLON.TransformNode | null, x: number, y: number, towardX: number, towardY: number): void {
    if (this.pieces.length === 0) return;
    this.originX = x;
    this.originY = y;
    this.baseAngle = 0;
    if (playerNode) {
      playerNode.computeWorldMatrix(true);
      playerNode.getWorldMatrix().decompose(this._scale, this._rot, this._pos);
      this.originX = this._pos.x;
      this.originY = this._pos.y;
      // Roll about the view axis only: the pieces tumble in the gameplay plane.
      const e = this._rot.toEulerAngles();
      this.baseAngle = Number.isFinite(e.z) ? e.z : 0;
      // Hide the living larva (owned by the characters track; restored on reset).
      playerNode.setEnabled(false);
      this.hiddenNode = playerNode;
    }
    const tl = Math.sqrt(towardX * towardX + towardY * towardY);
    this.tetherDirX = tl > 0.01 ? towardX / tl : 0;
    this.tetherDirY = tl > 0.01 ? towardY / tl : 1;
    this.whipSide = vrand() < 0.5 ? -1 : 1;

    const ca = Math.cos(this.baseAngle);
    const sa = Math.sin(this.baseAngle);
    const wall = ARENA_CONFIG.HORIZONTAL.WALL_LIMIT_X - 0.8;
    const mirror = vrand() < 0.5 ? -1 : 1;
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      const ly = p.localY * DEATH_SCALE;
      const dx = p.dirX * mirror;
      const dy = p.dirY;
      // Local -> world (rotation about Z).
      const wdx = dx * ca - dy * sa;
      const wdy = dx * sa + dy * ca;
      const px = this.originX - ly * sa + wdx * POP;
      const py = this.originY + ly * ca + wdy * POP;
      const speed = p.speed * (0.85 + vrand() * 0.3);
      let vx = wdx * speed + (vrand() - 0.5) * 2.0;
      const vy = wdy * speed + (vrand() - 0.5) * 2.0;
      // Keep the drift (v / drag) inside the walls.
      const room = vx > 0 ? wall - px : px + wall;
      if (Math.abs(vx) > Math.max(0, room) * PIECE_DRAG) vx = Math.sign(vx) * Math.max(0, room) * PIECE_DRAG;
      p.vx = vx;
      p.vy = vy;
      p.wz = p.spin * mirror * (0.8 + vrand() * 0.4);
      p.wx = (vrand() - 0.5) * 2.4;
      p.wy = (vrand() - 0.5) * 2.4;
      p.root.position.set(px, py, 0);
      BABYLON.Quaternion.RotationAxisToRef(BABYLON.Axis.Z, this.baseAngle, p.root.rotationQuaternion!);
      p.root.setEnabled(true);
    }
    for (let i = 0; i < this.fibres.length; i++) {
      this.fibres[i].snapAt = 0.32 + vrand() * 0.5;
    }

    // Small cold burst: sparks start outside the larva and race away; motes drift among the pieces.
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      const a = (i / this.sparks.length) * Math.PI * 2 + vrand() * 0.3;
      const r0 = 0.9 + vrand() * 0.5;
      const speed = 14 + vrand() * 18;
      s.x = this.originX + Math.cos(a) * r0;
      s.y = this.originY + Math.sin(a) * r0;
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed;
      s.life = 0.3 + vrand() * 0.35;
      s.size = 0.16 + vrand() * 0.12;
      s.cold = vrand();
    }
    for (let i = 0; i < this.motes.length; i++) {
      const s = this.motes[i];
      const a = vrand() * Math.PI * 2;
      const r0 = 0.5 + vrand() * 1.6;
      const speed = 1.5 + vrand() * 4;
      s.x = this.originX + Math.cos(a) * r0;
      s.y = this.originY + Math.sin(a) * r0;
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed + 1.0;
      s.life = 1.2 + vrand() * 1.4;
      s.size = 0.1 + vrand() * 0.1;
      s.cold = vrand();
    }

    this.age = 0;
    this.active = true;
  }

  /** Advance on the death clock. `dt` is the sim step, `timeScale` the active slow-motion. */
  public update(dt: number, timeScale: number): void {
    if (!this.active || dt <= 0) return;
    const effDt = timeScale < 0.999 ? Math.max(dt, (dt / Math.max(timeScale, 0.05)) * DEATH_RATE) : dt;
    this.step(effDt);
  }

  public step(dt: number): void {
    if (!this.active || dt <= 0) return;
    this.age += dt;
    const damp = Math.exp(-PIECE_DRAG * dt);
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      p.vy += PIECE_GRAVITY * dt;
      p.vx *= damp;
      p.vy *= damp;
      p.root.position.x += p.vx * dt;
      p.root.position.y += p.vy * dt;
      const spinDamp = Math.exp(-0.8 * dt);
      p.wz *= spinDamp;
      const q = p.root.rotationQuaternion;
      if (q) {
        BABYLON.Quaternion.FromEulerAnglesToRef(p.wx * dt, p.wy * dt, p.wz * dt, this._q);
        this._q.multiplyToRef(q, this._q2);
        q.copyFrom(this._q2);
        q.normalize();
      }
    }
    const sparkDamp = Math.exp(-4.0 * dt);
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      s.vx *= sparkDamp;
      s.vy = s.vy * sparkDamp - 6 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    const moteDamp = Math.exp(-1.5 * dt);
    for (let i = 0; i < this.motes.length; i++) {
      const s = this.motes[i];
      s.vx = s.vx * moteDamp + Math.sin(this.age * 2.3 + i) * 0.6 * dt;
      s.vy = s.vy * moteDamp - 0.8 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
  }

  /** World position of a piece's fracture end (top or bottom). */
  private endPoint(p: LarvaPiece, top: boolean, out: BABYLON.Vector3): BABYLON.Vector3 {
    this._v.set(0, top ? p.topY : p.bottomY, 0);
    const wm = p.root.computeWorldMatrix(true);
    BABYLON.Vector3.TransformCoordinatesToRef(this._v, wm, out);
    return out;
  }

  public render(): void {
    const glow = this.glow;
    const ribbon = this.ribbon;
    const rings = this.rings;
    if (!glow || !ribbon || !rings) return;
    if (!this.active) return;
    const a = this.age;

    glow.begin();
    ribbon.begin();
    rings.begin();

    // A brief cold pin-flash at the break and a thin ring that expands clear of the pieces.
    if (a < 0.08) {
      const k = 1 - a / 0.08;
      glow.push(this.originX, this.originY, FRONT_Z, 0, 1.7, 1.7, 1.4 * k, 1.9 * k, 2.2 * k);
    }
    if (a < 0.5) {
      const t = a / 0.5;
      const ease = 1 - (1 - t) * (1 - t) * (1 - t);
      const fade = (1 - t) * (1 - t);
      rings.pushRing(this.originX, this.originY, FRONT_Z, 1.4 + 5.6 * ease, 0.12 * (1 - 0.4 * t), 1.5 * fade, 2.0 * fade, 2.4 * fade);
    }
    // A faint cool halo behind the pieces lifts them off the death-red shaft.
    if (a < 2.5) {
      const k = Math.min(1, a / 0.06) * Math.max(0, 1 - a / 2.5);
      glow.push(this.originX, this.originY - a * 0.6, 1.5, 0, 7.5, 7.5, 0.16 * k, 0.32 * k, 0.42 * k);
    }

    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (a >= s.life) continue;
      const t = a / s.life;
      const k = (1 - t) * (1 - t);
      const speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
      const r = s.cold > 0.5 ? 1.2 : 2.0;
      glow.push(s.x, s.y, FRONT_Z, Math.atan2(s.vy, s.vx), s.size + speed * 0.05, s.size, r * k, 2.0 * k, 2.3 * k);
    }
    for (let i = 0; i < this.motes.length; i++) {
      const s = this.motes[i];
      if (a >= s.life) continue;
      const t = a / s.life;
      const k = (1 - t) * Math.min(1, a / 0.1);
      glow.push(s.x, s.y, FRONT_Z, 0, s.size, s.size, 1.3 * k, 1.35 * k, 1.7 * k);
    }

    this.drawFibres(ribbon, glow);
    this.drawTether(ribbon, glow);

    glow.end();
    ribbon.end();
    rings.end();
  }

  /** Silk fibres stretched between the pieces; each snaps, then its halves curl and fade. */
  private drawFibres(ribbon: GlowRibbon, glow: GlowSpriteBatch): void {
    const a = this.age;
    const fade = Math.max(0, 1 - a / 2.2);
    if (fade <= 0) return;
    const pa = this._pa;
    const pb = this._pb;
    for (let i = 0; i < this.fibres.length; i++) {
      const f = this.fibres[i];
      const A = this.pieces[f.a];
      const B = this.pieces[f.b];
      this.endPoint(A, false, pa);
      this.endPoint(B, true, pb);
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const c = 0.78 * fade;
      if (a < f.snapAt) {
        // Taut-but-fraying fibre: a slight bow plus a travelling ripple.
        const bow = f.bend * Math.min(0.55, len * 0.18);
        this.bridge(ribbon, pa.x, pa.y);
        for (let k = 0; k < FIBRE_POINTS; k++) {
          const s = k / (FIBRE_POINTS - 1);
          const env = Math.sin(s * Math.PI);
          const ripple = Math.sin(s * 9.0 - a * 30.0 + f.phase) * 0.12 * env;
          const off = bow * env + ripple;
          const w = 0.06 + 0.025 * env;
          ribbon.addPoint(pa.x + dx * s + nx * off, pa.y + dy * s + ny * off, FRONT_Z, w, SILK.r * c, SILK.g * c, SILK.b * c);
        }
        this.bridge(ribbon, pb.x, pb.y);
      } else {
        // Snapped: each half recoils toward its own piece and curls up as it unravels.
        const since = a - f.snapAt;
        const recoil = Math.max(0.15, 0.5 * Math.exp(-since * 2.2));
        const curl = Math.min(2.2, since * 5.0) * (f.bend > 0 ? 1 : -1);
        this.halfFibre(ribbon, pa.x, pa.y, dx / len, dy / len, len * recoil, curl, a, f.phase, c);
        this.halfFibre(ribbon, pb.x, pb.y, -dx / len, -dy / len, len * recoil, -curl, a, f.phase + 1.7, c);
        if (since < 0.12) {
          // The snap itself: a pinpoint of light where the fibre parted.
          const k = (1 - since / 0.12) * fade;
          glow.push(pa.x + dx * 0.5, pa.y + dy * 0.5, FRONT_Z, 0, 0.55, 0.55, 1.8 * k, 1.8 * k, 2.3 * k);
        }
      }
    }
  }

  private halfFibre(
    ribbon: GlowRibbon,
    x0: number,
    y0: number,
    dirX: number,
    dirY: number,
    length: number,
    curl: number,
    a: number,
    phase: number,
    c: number
  ): void {
    this.bridge(ribbon, x0, y0);
    let x = x0;
    let y = y0;
    let ang = Math.atan2(dirY, dirX);
    const step = length / (WISP_POINTS - 1);
    for (let k = 0; k < WISP_POINTS; k++) {
      const s = k / (WISP_POINTS - 1);
      const w = 0.075 * (1 - s * 0.7);
      const k2 = c * (1 - s * 0.5);
      ribbon.addPoint(x, y, FRONT_Z, w, SILK.r * k2, SILK.g * k2, SILK.b * k2);
      ang += (curl / (WISP_POINTS - 1)) + Math.sin(a * 14 + phase + s * 4) * 0.12;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
    }
    this.bridge(ribbon, x, y);
  }

  /** Severed tether end: from the head's spinneret, whipping and recoiling away from the Weaver. */
  private drawTether(ribbon: GlowRibbon, glow: GlowSpriteBatch): void {
    const a = this.age;
    if (a > 1.6) return;
    const head = this.pieces[0];
    const base = this.endPoint(head, true, this._pa);
    const fade = Math.max(0, 1 - a / 1.6);
    // Recoil: the free end springs back from the Weaver and shortens as it curls.
    const length = TETHER_LENGTH * (0.45 + 0.55 * Math.exp(-a * 2.4));
    const amp = 1.5 * Math.min(1, a * 9.0) * Math.exp(-a * 1.6);
    const px = -this.tetherDirY * this.whipSide;
    const py = this.tetherDirX * this.whipSide;
    this.bridge(ribbon, base.x, base.y);
    let tipX = base.x;
    let tipY = base.y;
    for (let k = 0; k < TETHER_POINTS; k++) {
      const s = k / (TETHER_POINTS - 1);
      const wave = Math.sin(s * 7.5 - a * 26.0) * amp * s;
      // The cut end lags behind the whip and drops as the line goes slack.
      const droop = s * s * a * 2.2;
      const x = base.x + this.tetherDirX * length * s + px * wave;
      const y = base.y + this.tetherDirY * length * s + py * wave - droop;
      // Silk-white along the strand, heating to a snapped magenta-red at the cut end.
      const hot = s * s;
      const r = (1.5 + 0.9 * hot) * fade;
      const g = (1.45 - 1.05 * hot) * fade;
      const b = (1.9 - 0.9 * hot) * fade;
      ribbon.addPoint(x, y, FRONT_Z, 0.12 - 0.06 * s, r, g, b);
      tipX = x;
      tipY = y;
    }
    this.bridge(ribbon, tipX, tipY);
    if (a < 0.45) {
      const k = (1 - a / 0.45) * fade;
      glow.push(tipX, tipY, FRONT_Z, 0, 0.9, 0.9, 2.4 * k, 0.5 * k, 1.0 * k);
    }
  }

  /** Zero-width, unlit join between two strands in the shared ribbon (draws nothing). */
  private bridge(ribbon: GlowRibbon, x: number, y: number): void {
    ribbon.addPoint(x, y, FRONT_Z, 0, 0, 0, 0);
  }

  public reset(): void {
    this.active = false;
    this.age = 0;
    for (let i = 0; i < this.pieces.length; i++) this.pieces[i].root.setEnabled(false);
    if (this.glow) this.glow.clear();
    if (this.ribbon) this.ribbon.clear();
    if (this.rings) this.rings.clear();
    if (this.hiddenNode) {
      this.hiddenNode.setEnabled(true);
      this.hiddenNode = null;
    }
  }

  public dispose(): void {
    this.reset();
    for (let i = 0; i < this.pieces.length; i++) this.pieces[i].root.dispose(false, false);
    this.pieces = [];
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.materials = [];
    if (this.glow) this.glow.dispose();
    if (this.ribbon) this.ribbon.dispose();
    if (this.rings) this.rings.dispose();
    this.glow = null;
    this.ribbon = null;
    this.rings = null;
  }
}
