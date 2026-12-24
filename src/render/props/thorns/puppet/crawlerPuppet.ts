/** A thorn crawler in hammered iron, told what the drawing is told. `x` runs toward its nose and `y` off the wall. */
import * as THREE from "three";
import { clamp01, vary } from "../../../../shared/math.ts";
import type { Dir } from "../../../../sim/types.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { GOLD, PALE, RED } from "../../../palette.ts";
import { mix3 } from "../../../engine/colour.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Going } from "../drawThorn.ts";

/** World units to one of the model's: its thorns then end where the game says they do, 1.6 off the wall and 1.2 either way. */
const SIZE = 0.36;
/** How far its back is turned to you, so that both rows of thorns show. */
const TILT = 0.24;
/** What it tumbles about, on its feet and rolled up. */
const MIDDLE = 1.36;
const ROLLED = 1.95;
const PLATES = 7;
const SIDES = ["L", "R"] as const;
/** White hot in the middle of the red. */
const HOT = mix3(mix3(RED, GOLD, 0.45), PALE, 0.25);

const at = new THREE.Vector3();
const to = new THREE.Vector3();

interface Thorn {
  readonly bone: THREE.Object3D;
  readonly tip: THREE.Vector3;
  /** From its head to its tail, 0 to 6, and which side of it. */
  readonly row: number;
  readonly side: number;
}

export class CrawlerPuppet {
  readonly root: THREE.Group;
  private readonly curl: (root: THREE.Object3D, k: number) => void;
  private readonly plates: readonly THREE.Object3D[];
  private readonly thorns: readonly Thorn[];
  private readonly legs: readonly { hip: THREE.Object3D; shin: THREE.Object3D; foot: THREE.Object3D; side: number; row: number }[];
  private readonly head: THREE.Object3D;
  private readonly feelers: readonly { stalk: THREE.Object3D; whisk: THREE.Object3D; jaw: THREE.Object3D; eye: THREE.Object3D; side: number }[];
  private hot = 0;

  constructor(root: THREE.Group, curl: (root: THREE.Object3D, k: number) => void) {
    this.root = root;
    this.curl = curl;
    const bones = bonesOf(root);
    const tips = root.userData.tips as Record<string, THREE.Vector3>;
    this.plates = Array.from({ length: PLATES }, (_, i) => joint(bones, `plate${i}`));
    this.head = joint(bones, "head");
    this.thorns = SIDES.flatMap((s, side) => this.plates.map((_, row) => ({ bone: joint(bones, `thorn${row}${s}`), tip: tips[`thorn${row}${s}`] as THREE.Vector3, row, side: side * 2 - 1 })));
    this.legs = SIDES.flatMap((s, side) => [0, 1, 2].map((row) => ({ hip: joint(bones, `hip${row}${s}`), shin: joint(bones, `shin${row}${s}`), foot: joint(bones, `foot${row}${s}`), side: side * 2 - 1, row })));
    this.feelers = SIDES.map((s, side) => ({ stalk: joint(bones, `feeler${s}`), whisk: joint(bones, `whisk${s}`), jaw: joint(bones, `jaw${s}`), eye: joint(bones, `eye${s}`), side: side * 2 - 1 }));
    root.scale.setScalar(SIZE);
    root.rotation.order = "ZXY";
  }

  /** On the wall of that side, at that height. */
  walk(wall: number, y: number, side: Dir, g: Going): void {
    this.root.position.set(wall, y, 0);
    this.root.rotation.set(TILT, side > 0 ? Math.PI : 0, (side * Math.PI) / 2);
    this.pose(g);
  }

  /** In the air, turned by `angle`, with its middle where it would have been half a unit off the wall. */
  tumble(x: number, y: number, angle: number, side: Dir, g: Going, over: number): void {
    const { root } = this;
    root.rotation.set(TILT + over, side > 0 ? Math.PI : 0, (side * Math.PI) / 2 + angle);
    at.set(0, (MIDDLE + (ROLLED - MIDDLE) * g.curl) * SIZE, 0).applyEuler(root.rotation);
    root.position.set(x, y, 0).sub(at);
    this.pose(g);
  }

  private pose(g: Going): void {
    const flat = 1 - g.curl;
    this.hot = clamp01(0.25 + 0.75 * Math.max(g.alert, 0.4 * g.raise));
    this.curl(this.root, g.curl);

    // The wave of its walking runs through the plates from the tail, and it breathes when it stands.
    this.plates.forEach((plate, i) => {
      const p = g.gait - (PLATES - 1 - i) * 0.85;
      plate.position.x += Math.sin(p) * 0.2 * g.going * flat;
      plate.position.y += (Math.cos(p) * 0.17 * g.going + Math.sin(g.clock * 2.1 + i * 0.4) * 0.035) * flat;
      plate.rotation.z += (Math.cos(p) * 0.05 * g.going + (i - 3) * 0.02 * g.alert) * flat;
    });
    this.bristle(g, flat);

    for (const { foot, hip, row, shin, side } of this.legs) {
      const p = g.gait + row * 2.1 + (side > 0 ? Math.PI : 0);
      const lift = Math.max(0, Math.cos(p)) * g.going;
      hip.rotation.y += side * Math.sin(p) * 0.34 * (0.15 + g.going) * flat;
      hip.rotation.x -= side * lift * 0.4 * flat;
      shin.rotation.z += Math.sin(p + 0.6) * 0.16 * g.going * flat;
      foot.rotation.x += side * lift * 0.35 * flat;
    }

    // Low while it walks, up when it is wondering, and drawn in when it has found you.
    const { head } = this;
    head.rotation.z += (g.sniff * (0.42 + Math.sin(g.clock * 9) * 0.07) - g.alert * 0.1 + Math.sin(g.gait) * 0.05 * g.going) * flat;
    head.rotation.y += Math.sin(g.clock * 1.3) * 0.16 * (1 - g.alert) * flat;
    head.scale.multiplyScalar(1 + 0.22 * flat);
    head.position.y += g.sniff * 0.22 * flat;
    head.position.x -= g.alert * 0.12 * flat;
    for (const { eye, jaw, side, stalk, whisk } of this.feelers) {
      // One taps the wall while the other tastes the air.
      const beat = Math.sin(g.clock * (5 + 3 * g.sniff) + (side > 0 ? Math.PI : 0));
      stalk.rotation.z += (beat * (0.22 + 0.2 * g.sniff) + g.alert * 0.7) * flat;
      stalk.rotation.y += side * beat * 0.12 * flat;
      whisk.rotation.z += beat * 0.35 * flat;
      jaw.rotation.x += side * Math.sin(g.clock * 6) * 0.2 * (0.4 + g.alert) * flat;
      eye.scale.setScalar(1 + 0.3 * g.alert);
    }
  }

  /** They lie along its back until it has noticed you. The ones by its head go up first. */
  private bristle(g: Going, flat: number): void {
    for (const { bone, row, side } of this.thorns) {
      const k = 1 - (row / (PLATES - 1)) * 2;
      const up = clamp01(g.raise * 1.25 - 0.25 * (1 - (k + 1) / 2)) + Math.max(0, g.raise - 1);
      const shiver = Math.sin(g.clock * 17 + row * 2.7 + side) * 0.05 * g.alert;
      bone.rotation.z += ((1 - up) * (0.46 - 0.3 * Math.max(0, -k)) + shiver + (vary(g.id, row + (side > 0 ? 9 : 30)) - 0.5) * 0.1) * flat;
    }
  }

  /** The heat in the points, over the picture: nothing else down there is as bright. */
  shine(s: ShapeBatch, scale: number): void {
    const { hot } = this;
    for (const { bone, tip } of this.thorns) {
      to.copy(tip).applyMatrix4(bone.matrixWorld).multiplyScalar(1 / scale);
      at.copy(tip).multiplyScalar(0.55).applyMatrix4(bone.matrixWorld).multiplyScalar(1 / scale);
      // Those on the far side of it are behind it.
      const near = clamp01(0.6 + to.z);
      s.line(at.x, at.y, to.x, to.y, 0.03, 0.02, HOT, (0.3 + 0.55 * hot) * near, 0.7);
      s.glow(to.x, to.y, 0.16 + 0.12 * hot, RED, (0.2 + 0.26 * hot) * near);
    }
    for (const { eye, side } of this.feelers) {
      if (side * Math.cos(this.root.rotation.y) < 0) continue;
      at.setFromMatrixPosition(eye.matrixWorld).multiplyScalar(1 / scale);
      s.glow(at.x, at.y, 0.2, RED, 0.06 + 0.2 * hot);
    }
  }
}
