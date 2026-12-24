/** A lantern grub in cloth and paper, told what the drawing is told: in its lantern, or out of it. */
import * as THREE from "three";
import { clamp01, lerp } from "../../../../shared/math.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { GOLD, RED } from "../../../palette.ts";
import { mix3 } from "../../../engine/colour.ts";
import { Arm, bonesOf, joint } from "../../puppet/joints.ts";
import type { Look } from "../drawGrub.ts";
import type { Loose } from "../escaped.ts";
import { heaveOf } from "../drawLantern.ts";
import type { LanternMind } from "../lanternMind.ts";

/** World units to one of the model's: the lantern is then as wide as the game holds it by. */
const SIZE = 0.5;
/** The middle of the lantern, and the neck, on the model. */
const BELLY = -0.51;
const NECK = 1.17;
/** Its face is what you read, so it is a little large. */
const HEAD = 1.24;
/** How far up its wings are as built, in radians, fore and hind. */
const BUILT = [0.79, -0.28] as const;
const SIDES = ["L", "R"] as const;
/** What a point of its armour looks like, over the picture. */
const HOT = mix3(RED, GOLD, 0.5);

const at = new THREE.Vector3();
const to = new THREE.Vector3();
const pole = new THREE.Vector3();

interface Half {
  readonly side: number;
  readonly fore: THREE.Object3D;
  readonly hind: THREE.Object3D;
  readonly eye: THREE.Object3D;
  readonly lid: THREE.Object3D;
  readonly brow: THREE.Object3D;
  readonly feeler: THREE.Object3D;
  readonly arm: Arm;
  readonly legs: readonly (readonly [thigh: THREE.Object3D, shin: THREE.Object3D, foot: THREE.Object3D])[];
}

export interface Fire {
  lit: { value: number };
  flame: { value: THREE.Vector3 };
}

export class GrubPuppet {
  readonly root: THREE.Group;
  private readonly fire: Fire;
  private readonly armoured: boolean;
  private readonly halves: readonly Half[];
  private readonly lantern: THREE.Object3D;
  private readonly paper: THREE.Object3D;
  private readonly neck: THREE.Object3D;
  private readonly head: THREE.Object3D;
  private readonly tassel: THREE.Object3D;
  private readonly skirt: THREE.Object3D;
  private readonly worm: readonly THREE.Object3D[];
  private readonly thorns: readonly THREE.Object3D[];
  private pride = 0;

  constructor(root: THREE.Group, fire: Fire) {
    this.root = root;
    this.fire = fire;
    const bones = bonesOf(root);
    const by = (name: string): THREE.Object3D => joint(bones, name);
    this.armoured = "armour" in bones;
    this.lantern = by("lantern");
    this.paper = by("paper");
    this.neck = by("neck");
    this.head = by("head");
    this.tassel = by("tassel");
    this.skirt = by("skirt");
    this.worm = Array.from({ length: 5 }, (_, i) => by(`worm${i}`));
    this.thorns = this.armoured ? Array.from({ length: 7 }, (_, i) => by(`thorn${i}`)) : [];
    this.halves = SIDES.map((s, i) => ({
      side: i * 2 - 1, fore: by(`wing${s}`), hind: by(`hind${s}`), eye: by(`eye${s}`), lid: by(`lid${s}`), brow: by(`brow${s}`), feeler: by(`feeler${s}`),
      arm: new Arm(by(`arm${s}`), by(`fore${s}`), by(`hand${s}`)),
      legs: ["Out", "In"].map((n) => [by(`thigh${n}${s}`), by(`shin${n}${s}`), by(`foot${n}${s}`)] as const)
    }));
    root.rotation.order = "ZYX";
    this.head.scale.setScalar(HEAD);
  }

  /** In its lantern, belly at (x, y). `armour` is the side it is armoured on. */
  hang(m: LanternMind, x: number, y: number, armour: number, load: number): void {
    const { fire, lantern, paper, root, skirt, tassel, worm } = this;
    const q = m.squash.at;
    const k = SIZE * (1 - q);
    const angle = m.lean.at;
    (worm[0] as THREE.Object3D).visible = false;
    paper.visible = true;
    // The model has its armour on the right.
    root.scale.set(SIZE * (1 + q * 0.6) * (armour < 0 ? -1 : 1), k, SIZE * (1 + q * 0.6));
    root.rotation.set(0.04 * Math.sin(m.clock * 1.3), m.yaw.at * (this.armoured ? 0.35 : 1), angle);
    root.position.set(x + Math.sin(angle) * BELLY * k, y + heaveOf(m) - Math.cos(angle) * BELLY * k, 0);
    fire.lit.value = 0.08 + 0.72 * m.lit * m.lit + 0.45 * load;
    fire.flame.value.set(0.1 + m.flame * 2.2, -0.12 + 0.05 * Math.sin(m.clock * 9), 0);
    lantern.rotation.set(0, 0, 0);
    tassel.rotation.z = m.dangle.at * 0.8;
    skirt.rotation.z = m.dangle.at * 0.7 + Math.sin(m.clock * 4) * 0.04;
    this.kick(m);
    this.face(m, angle * -0.55, angle * 0.45, armour < 0 ? -1 : 1);
    this.fly(m.beat, m.effort, Math.max(m.doze, m.shy * 0.25), 1);
    this.pride = m.pride;
    this.thorns.forEach((t, i) => {
      t.rotation.z = Math.sin(m.clock * 2.1 + i) * 0.03 + Math.sin(m.clock * 31 + i * 2) * 0.05 * m.pride * (Math.sin(m.clock * 1.3) > 0.7 ? 1 : 0);
      t.scale.setScalar(1 + 0.08 * m.pride);
    });
  }

  /** Out of it, and only what there is of it, which is not much. */
  loop(f: Loose): void {
    const { lantern, paper, root, worm } = this;
    const k = SIZE * 0.86;
    const angle = f.vx * -0.05;
    paper.visible = false;
    (worm[0] as THREE.Object3D).visible = true;
    root.scale.setScalar(k);
    root.rotation.set(0, Math.sin(f.age * 5) * 0.25, angle);
    root.position.set(f.x + Math.sin(angle) * NECK * k, f.y + Math.sin(f.beat) * 0.05 - Math.cos(angle) * NECK * k, 0);
    lantern.rotation.set(0, 0, 0);
    // The end of it comes round last.
    worm.forEach((w, i) => {
      w.rotation.set(Math.sin(f.clock * 7 - i) * 0.1, 0, Math.sin(f.clock * 9 - i) * 0.16 - f.vx * 0.012);
    });
    this.face(f, 0, angle, 1);
    this.fly(f.beat, 0.8, 0, 0.8);
  }

  /** Four of them, treading air. */
  private kick(m: LanternMind): void {
    this.halves.forEach(({ legs, side }, h) => {
      legs.forEach(([thigh, shin, foot], i) => {
        const kick = Math.sin(m.clock * (3 + 15 * m.dismay) + (h * 2 + i) * 1.9) * (0.1 + 0.4 * m.dismay);
        thigh.rotation.set(-0.5 * m.doze + kick * 0.7, 0, kick * 0.5 + m.dangle.at * 0.35);
        shin.rotation.set(1.1 * m.doze + Math.abs(kick) * 0.8, 0, side * -0.05 + m.dangle.at * 0.3);
        foot.rotation.z = m.dangle.at * 0.3 - kick * 0.4;
      });
    });
  }

  /** Down fast, up slow, and the hind pair after the fore. */
  private fly(beat: number, effort: number, fold: number, size: number): void {
    const swing = lerp(0.42, 0.72, effort);
    for (const { fore, hind, side } of this.halves) {
      // On its armoured side they only beat backward, clear of the thorns.
      const caged = this.armoured && side > 0;
      [fore, hind].forEach((wing, i) => {
        const p = beat - i * 0.7;
        const stroke = p + 0.4 * Math.sin(p);
        const up = lerp((i ? -0.16 : 0.42) + Math.sin(stroke) * swing * (i ? 0.7 : 1), i ? -0.75 : -0.12, fold);
        const back = lerp(0.12 + 0.3 * (1 - Math.cos(stroke - 0.5)), 0.75, fold);
        const z = up - (BUILT[i] as number);
        wing.rotation.set(0, side * (back + (caged ? 0.45 : 0)), side * (caged ? Math.max(z, -0.25) * 0.6 : z));
        wing.scale.setScalar(size * (i ? 1 : 1.14));
      });
    }
  }

  /** `level` is how far its head turns back against its leaning, `angle` how far it leans still, and `flip` -1 for one seen in a mirror. */
  private face(m: Look, level: number, angle: number, flip: number): void {
    const { head, neck } = this;
    const gu = (m.gazeX * Math.cos(angle) + m.gazeY * Math.sin(angle)) * flip;
    const gv = m.gazeY * Math.cos(angle) - m.gazeX * Math.sin(angle);
    const worry = Math.max(m.dismay, m.dread);
    const proud = m.pride * (1 - m.dismay);
    const chin = m.pride * 0.07 - m.dismay * 0.03 - m.doze * 0.08;
    const lids = Math.max(Math.sin(m.blink * Math.PI), m.doze, proud * 0.5);
    const droop = Math.max(m.dismay * 0.8, m.shy, m.doze * 0.8, m.dread) - m.pride * 0.35;
    neck.rotation.z = level * 0.5 * flip;
    head.rotation.set(-gv * 0.22 - chin * 2.4 + m.shy * 0.2, gu * 0.38, level * 0.5 * flip + Math.sin(m.clock * 1.1) * 0.05);
    for (const { arm, brow, eye, feeler, lid, side } of this.halves) {
      eye.rotation.set(-gv * 0.5, gu * 0.5, 0);
      eye.scale.setScalar(1.06 + 0.16 * m.dismay + 0.12 * m.dread);
      lid.rotation.x = -0.95 + lids * 2.4;
      lid.scale.copy(eye.scale);
      // Up in the middle when it is worried, and down when it has a high opinion of itself.
      brow.rotation.z = side * (-0.42 * worry + 0.2 * proud);
      brow.position.y = (this.browAt ??= brow.position.y) + 0.1 * worry - 0.05 * proud;
      const quiver = Math.sin(m.clock * 11 + side) * 0.05 * (1 + m.dismay * 2);
      feeler.rotation.set(droop * 0.35, 0, side * (quiver - droop * 0.85));
      this.hands(m, arm, side);
    }
  }
  private browAt: number | null = null;

  /** Resting on the paper, wringing, on its hips, over its eyes, or patting itself on the belly. */
  private hands(m: Look, arm: Arm, side: number): void {
    const fret = Math.sin(m.clock * 13) * 0.12 * m.dismay;
    to.copy(arm.rest);
    pole.set(side, -0.3, 0.3);
    const go = (x: number, y: number, z: number, k: number): void => {
      to.lerp(at.set(x, y, z), clamp01(k));
    };
    go(side * 0.13 + fret, -0.12 + fret * side, 1.62, m.dismay);
    go(side * 0.86, -0.62, 1.2, m.pride);
    go(side * 0.34, 0.86, 1.62, m.shy * 1.6);
    const slap = Math.abs(Math.sin(m.clock * 9));
    go(side * 0.5, -0.85, 1.95 + 0.3 * slap, m.pat);
    if (m.pride > 0.3) pole.set(side, 0.1, -0.1);
    arm.reach(to, pole);
  }

  /** The heat in the points of its armour, over the picture: that is the side to keep away from. */
  shine(s: ShapeBatch, scale: number): void {
    for (const t of this.thorns) {
      to.copy(t.userData.tip as THREE.Vector3).applyMatrix4(t.matrixWorld).multiplyScalar(1 / scale);
      at.copy(t.userData.tip as THREE.Vector3).multiplyScalar(0.6).applyMatrix4(t.matrixWorld).multiplyScalar(1 / scale);
      s.line(at.x, at.y, to.x, to.y, 0.035, 0.018, HOT, 0.5, 0.8);
      s.glow(to.x, to.y, 0.3, RED, 0.4 + 0.15 * this.pride);
    }
  }
}
